-- Safe to apply before enabling billing. No existing projects or accounts are changed.
create table public.mebella_billing_config (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into public.mebella_billing_config default values;

create table public.mebella_trials (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  starts_at timestamptz not null default statement_timestamp()
);
create table public.mebella_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  amount integer not null default 5000000 check (amount = 5000000),
  started_at timestamptz not null default statement_timestamp(),
  closed boolean not null default false
);
create unique index mebella_one_open_bill on public.mebella_orders(owner_id) where not closed;
create index mebella_bills_owner on public.mebella_orders(owner_id);
create table public.mebella_payme_transactions (
  id text primary key,
  order_id uuid not null references public.mebella_orders(id),
  time bigint not null,
  create_time bigint not null,
  perform_time bigint not null default 0,
  cancel_time bigint not null default 0,
  state integer not null default 1 check (state in (1,2,-1,-2)),
  reason integer,
  paid_until timestamptz
);
create index mebella_payme_time on public.mebella_payme_transactions(time);
create unique index mebella_one_payme_attempt on public.mebella_payme_transactions(order_id) where state in (1,2);

alter table public.mebella_billing_config enable row level security;
alter table public.mebella_trials enable row level security;
alter table public.mebella_orders enable row level security;
alter table public.mebella_payme_transactions enable row level security;
revoke all on public.mebella_billing_config,public.mebella_trials,public.mebella_orders,public.mebella_payme_transactions from public,anon,authenticated;
grant select,insert,update on public.mebella_billing_config,public.mebella_trials,public.mebella_orders,public.mebella_payme_transactions to service_role;

create schema if not exists mebella_private;
revoke all on schema mebella_private from public,anon,authenticated;
grant usage on schema mebella_private to service_role,authenticated;
create function mebella_private.can_use_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    not (select enabled from public.mebella_billing_config where singleton)
    or exists(select 1 from public.mebella_trials where owner_id=auth.uid() and starts_at+interval '168 hours'>statement_timestamp())
    or exists(select 1 from public.mebella_orders o join public.mebella_payme_transactions t on o.id=t.order_id
      where o.owner_id=auth.uid() and t.state=2 and t.paid_until>statement_timestamp())
  );
$$;
revoke all on function mebella_private.can_use_editor() from public,anon,authenticated;
grant execute on function mebella_private.can_use_editor() to authenticated;
create policy "Current Mebella access required" on public.mebella_projects as restrictive
for all to authenticated using ((select mebella_private.can_use_editor())) with check ((select mebella_private.can_use_editor()));

create function public.mebella_billing_session(p_user uuid,p_checkout boolean) returns jsonb
language plpgsql security invoker set search_path = '' set timezone = 'Asia/Tashkent' as $$
declare
  trial_end timestamptz;
  paid_end timestamptz;
  bill public.mebella_orders%rowtype;
begin
  if not coalesce((select enabled from public.mebella_billing_config where singleton),false) then
    return jsonb_build_object('status','off');
  end if;
  insert into public.mebella_trials(owner_id) values(p_user) on conflict do nothing;
  select starts_at+interval '168 hours' into trial_end from public.mebella_trials where owner_id=p_user for update;
  select max(t.paid_until) into paid_end from public.mebella_payme_transactions t join public.mebella_orders o on o.id=t.order_id where o.owner_id=p_user and t.state=2;
  if paid_end>statement_timestamp() then return jsonb_build_object('status','paid','until',paid_end); end if;
  if trial_end>statement_timestamp() then return jsonb_build_object('status','trial','until',trial_end); end if;
  if p_checkout then
    insert into public.mebella_orders(owner_id) values(p_user)
    on conflict (owner_id) where not closed do update set owner_id=excluded.owner_id returning * into bill;
    if bill.closed then return jsonb_build_object('status','expired'); end if;
    -- Perform may have closed the previous order while checkout waited on an index lock.
    if exists(select 1 from public.mebella_payme_transactions t join public.mebella_orders o on o.id=t.order_id where o.owner_id=p_user and t.state=2 and t.paid_until>statement_timestamp()) then
      update public.mebella_orders set closed=true where id=bill.id;
      return jsonb_build_object('status','refresh');
    end if;
    return jsonb_build_object('status','expired','order',jsonb_build_object('id',bill.id,'amount',bill.amount));
  end if;
  return jsonb_build_object('status','expired');
end;
$$;

create function mebella_private.payme_result(t public.mebella_payme_transactions, method text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('result',jsonb_build_object('transaction',t.id,'state',t.state) ||
    case method
      when 'CreateTransaction' then jsonb_build_object('create_time',t.create_time)
      when 'PerformTransaction' then jsonb_build_object('perform_time',t.perform_time)
      when 'CancelTransaction' then jsonb_build_object('cancel_time',t.cancel_time)
      else jsonb_build_object('create_time',t.create_time,'perform_time',t.perform_time,'cancel_time',t.cancel_time,'reason',t.reason)
    end);
$$;
revoke all on function mebella_private.payme_result(public.mebella_payme_transactions,text) from public,anon,authenticated;
grant execute on function mebella_private.payme_result(public.mebella_payme_transactions,text) to service_role;

create function public.mebella_payme(p_method text,p_params jsonb) returns jsonb
language plpgsql security invoker set search_path = '' set timezone = 'Asia/Tashkent' as $$
declare
  t public.mebella_payme_transactions%rowtype;
  bill public.mebella_orders%rowtype;
  now_ms bigint := floor(extract(epoch from statement_timestamp())*1000);
  order_key text := p_params#>>'{account,order_id}';
  txn_key text := p_params->>'id';
  reason_key text := p_params->>'reason';
  cannot_perform constant jsonb := '{"error":{"code":-31008,"message":"Transaction cannot be performed"}}';
  invalid_params constant jsonb := '{"error":{"code":-32602,"message":"Invalid params"}}';
begin
  if p_method='GetStatement' then
    if coalesce(p_params->>'from','') !~ '^[0-9]{1,15}$' or coalesce(p_params->>'to','') !~ '^[0-9]{1,15}$' then return invalid_params; end if;
    return jsonb_build_object('result',jsonb_build_object('transactions', coalesce((
      select jsonb_agg(jsonb_build_object('id',p.id,'time',p.time,'amount',o.amount,'account',jsonb_build_object('order_id',o.id),
        'create_time',p.create_time,'perform_time',p.perform_time,'cancel_time',p.cancel_time,
        'transaction',p.id,'state',p.state,'reason',p.reason) order by p.time,p.id)
      from public.mebella_payme_transactions p join public.mebella_orders o on p.order_id=o.id
      where p.time between (p_params->>'from')::bigint and (p_params->>'to')::bigint
    ),'[]'::jsonb)));
  end if;

  if p_method in ('CreateTransaction','PerformTransaction','CancelTransaction','CheckTransaction') and
    (jsonb_typeof(p_params->'id') is distinct from 'string' or char_length(txn_key) not between 1 and 128) then return invalid_params; end if;

  if p_method in ('CheckPerformTransaction','CreateTransaction') then
    -- An advisory lock serializes identical provider transaction IDs, even across orders.
    if p_method='CreateTransaction' then perform pg_advisory_xact_lock(hashtextextended(txn_key,436721)); end if;
    if coalesce(order_key,'') ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then
      select * into bill from public.mebella_orders where id=order_key::uuid for update;
    end if;
    if bill.id is null then return '{"error":{"code":-31050,"message":"Order not found","data":"order_id"}}'; end if;
    if p_params->'amount' is distinct from to_jsonb(bill.amount) then return '{"error":{"code":-31001,"message":"Incorrect amount"}}'; end if;
    if p_method='CreateTransaction' then
      if coalesce(p_params->>'time','') !~ '^[0-9]{1,15}$' then return invalid_params; end if;
      select * into t from public.mebella_payme_transactions where id=txn_key for update;
      if found then
        if t.order_id<>bill.id or t.state<>1 then return cannot_perform; end if;
        if now_ms-t.time>=43200000 then
          update public.mebella_payme_transactions set state=-1,cancel_time=now_ms,reason=4 where id=t.id;
          return cannot_perform;
        end if;
        return mebella_private.payme_result(t,p_method);
      end if;
    end if;
    if bill.closed or not coalesce((select enabled from public.mebella_billing_config where singleton),false) then return cannot_perform; end if;
    update public.mebella_payme_transactions set state=-1,cancel_time=now_ms,reason=4
      where order_id=bill.id and state=1 and now_ms-time>=43200000;
    if exists(select 1 from public.mebella_payme_transactions where order_id=bill.id and state in (1,2)) then return cannot_perform; end if;
    if p_method='CheckPerformTransaction' then return '{"result":{"allow":true}}'; end if;
    if now_ms-(p_params->>'time')::bigint>=43200000 or (p_params->>'time')::bigint>now_ms+300000 then return cannot_perform; end if;
    insert into public.mebella_payme_transactions(id,order_id,time,create_time)
      values(txn_key,bill.id,(p_params->>'time')::bigint,now_ms) returning * into t;
    return mebella_private.payme_result(t,p_method);
  end if;

  if p_method not in ('CheckTransaction','PerformTransaction','CancelTransaction') then return '{"error":{"code":-32601,"message":"Unknown method"}}'; end if;
  select o.* into bill from public.mebella_payme_transactions p join public.mebella_orders o on p.order_id=o.id where p.id=txn_key for update of o;
  if not found then return '{"error":{"code":-31003,"message":"Transaction not found"}}'; end if;
  select * into t from public.mebella_payme_transactions where id=txn_key for update;
  if t.state=1 and now_ms-t.time>=43200000 then
    update public.mebella_payme_transactions set state=-1,cancel_time=now_ms,reason=4 where id=t.id returning * into t;
  end if;
  if p_method='PerformTransaction' and t.state<>2 then
    if t.state<>1 or bill.closed then return cannot_perform; end if;
    update public.mebella_payme_transactions set state=2,perform_time=now_ms,paid_until=statement_timestamp()+interval '1 month' where id=t.id returning * into t;
    update public.mebella_orders set closed=true where id=bill.id;
  elsif p_method='CancelTransaction' and t.state>0 then
    if coalesce(reason_key,'') !~ '^[1-9][0-9]{0,2}$' then return invalid_params; end if;
    update public.mebella_payme_transactions set state=case when t.state=2 then -2 else -1 end,
      cancel_time=now_ms,reason=reason_key::integer where id=t.id returning * into t;
  end if;
  return mebella_private.payme_result(t,p_method);
end;
$$;
revoke all on function public.mebella_billing_session(uuid,boolean),public.mebella_payme(text,jsonb) from public,anon,authenticated;
grant execute on function public.mebella_billing_session(uuid,boolean),public.mebella_payme(text,jsonb) to service_role;
