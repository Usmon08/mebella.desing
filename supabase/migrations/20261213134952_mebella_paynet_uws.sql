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
  payment_code text not null unique check (payment_code ~ '^[1-9][0-9]{11}$'),
  owner_id uuid references auth.users(id) on delete set null,
  amount integer not null default 5000000 check (amount = 5000000),
  started_at timestamptz not null default statement_timestamp(),
  closed boolean not null default false
);
create unique index mebella_one_open_bill on public.mebella_orders(owner_id) where not closed;
create index mebella_bills_owner on public.mebella_orders(owner_id);
create table public.mebella_paynet_transactions (
  id integer generated always as identity primary key,
  transaction_id text not null unique check (transaction_id ~ '^[1-9][0-9]{0,18}$'),
  service_id integer not null,
  order_id uuid not null unique references public.mebella_orders(id),
  paid_at timestamptz not null,
  paid_until timestamptz not null,
  cancelled_at timestamptz
);
create index mebella_paynet_paid_at on public.mebella_paynet_transactions(service_id,paid_at) where cancelled_at is null;

alter table public.mebella_billing_config enable row level security;
alter table public.mebella_trials enable row level security;
alter table public.mebella_orders enable row level security;
alter table public.mebella_paynet_transactions enable row level security;
revoke all on public.mebella_billing_config,public.mebella_trials,public.mebella_orders,public.mebella_paynet_transactions from public,anon,authenticated;
grant select,insert,update on public.mebella_billing_config,public.mebella_trials,public.mebella_orders,public.mebella_paynet_transactions to service_role;

create schema if not exists mebella_private;
revoke all on schema mebella_private from public,anon,authenticated;
grant usage on schema mebella_private to service_role,authenticated;
create function mebella_private.can_use_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    not (select enabled from public.mebella_billing_config where singleton)
    or exists(select 1 from public.mebella_trials where owner_id=auth.uid() and starts_at+interval '168 hours'>statement_timestamp())
    or exists(select 1 from public.mebella_orders o join public.mebella_paynet_transactions t on o.id=t.order_id
      where o.owner_id=auth.uid() and t.cancelled_at is null and t.paid_until>statement_timestamp())
  );
$$;
revoke all on function mebella_private.can_use_editor() from public,anon,authenticated;
grant execute on function mebella_private.can_use_editor() to authenticated;
create policy "Current Mebella access required" on public.mebella_projects as restrictive
for all to authenticated using ((select mebella_private.can_use_editor())) with check ((select mebella_private.can_use_editor()));

grant usage on sequence public.mebella_paynet_transactions_id_seq to service_role;

create function public.mebella_billing_session(p_user uuid,p_offer text) returns jsonb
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
  select max(t.paid_until) into paid_end from public.mebella_paynet_transactions t join public.mebella_orders o on o.id=t.order_id where o.owner_id=p_user and t.cancelled_at is null;
  if paid_end>statement_timestamp() then return jsonb_build_object('status','paid','until',paid_end); end if;
  if trial_end>statement_timestamp() then return jsonb_build_object('status','trial','until',trial_end); end if;
  if p_offer is not null then
    insert into public.mebella_orders(owner_id,payment_code) values(p_user,p_offer)
    on conflict (owner_id) where not closed do update set owner_id=excluded.owner_id returning * into bill;
    if bill.closed then return jsonb_build_object('status','expired'); end if;
    -- Perform may have closed the previous order while checkout waited on an index lock.
    if exists(select 1 from public.mebella_paynet_transactions t join public.mebella_orders o on o.id=t.order_id where o.owner_id=p_user and t.cancelled_at is null and t.paid_until>statement_timestamp()) then
      update public.mebella_orders set closed=true where id=bill.id;
      return jsonb_build_object('status','refresh');
    end if;
    return jsonb_build_object('status','expired','order',jsonb_build_object('code',bill.payment_code,'amount',bill.amount));
  end if;
  return jsonb_build_object('status','expired');
end;
$$;

create function public.mebella_paynet_uws(
  p_method text,p_service integer,p_txn text,p_code text,p_amount integer,
  p_from timestamp without time zone,p_to timestamp without time zone
) returns jsonb
language plpgsql security invoker set search_path='' set timezone='Asia/Tashkent' as $$
declare
  bill public.mebella_orders%rowtype;
  trn public.mebella_paynet_transactions%rowtype;
  stamp text := to_char(statement_timestamp(),'YYYY-MM-DD HH24:MI:SS');
  not_found constant jsonb := '{"error":{"code":302,"message":"Account not found"}}';
  inactive constant jsonb := '{"error":{"code":100,"message":"Service unavailable"}}';
begin
  if p_service is null or p_service<1 then return '{"error":{"code":305,"message":"Service not found"}}'; end if;
  if p_method='GetStatement' then
    if p_from is null or p_to is null or p_from>p_to then return '{"error":{"code":414,"message":"Invalid date"}}'; end if;
    return jsonb_build_object('result',jsonb_build_object('statements',coalesce((
      select jsonb_agg(jsonb_build_object('amount',o.amount,'transactionId',t.transaction_id,
        'providerTrnId',t.id,'timestamp',to_char(t.paid_at,'YYYY-MM-DD HH24:MI:SS')) order by t.paid_at,t.id)
      from public.mebella_paynet_transactions t join public.mebella_orders o on o.id=t.order_id
      where t.service_id=p_service and t.cancelled_at is null
        and t.paid_at>=p_from at time zone 'Asia/Tashkent'
        and t.paid_at<(p_to + interval '1 second') at time zone 'Asia/Tashkent'
    ),'[]'::jsonb)));
  end if;

  if p_method='PerformTransaction' then
    if p_txn is null or p_txn !~ '^[1-9][0-9]{0,18}$' then return '{"error":{"code":-32602,"message":"Invalid transactionId"}}'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_txn,702018));
    if exists(select 1 from public.mebella_paynet_transactions where transaction_id=p_txn) then
      return '{"error":{"code":201,"message":"Transaction already exists"}}';
    end if;
  end if;
  if p_method in ('GetInformation','PerformTransaction') then
    if not coalesce((select enabled from public.mebella_billing_config where singleton),false) then return inactive; end if;
    select * into bill from public.mebella_orders where payment_code=p_code for update;
    if not found or bill.owner_id is null or bill.closed then return not_found; end if;
    if p_method='GetInformation' then
      return jsonb_build_object('result',jsonb_build_object('status',0,'timestamp',stamp,
        'fields',jsonb_build_object('client_id',bill.payment_code)));
    end if;
    if p_amount is distinct from bill.amount then return '{"error":{"code":413,"message":"Incorrect amount"}}'; end if;
    insert into public.mebella_paynet_transactions(transaction_id,service_id,order_id,paid_at,paid_until)
    values (p_txn,p_service,bill.id,statement_timestamp(),statement_timestamp()+interval '1 month') returning * into trn;
    update public.mebella_orders set closed=true where id=bill.id;
    return jsonb_build_object('result',jsonb_build_object('providerTrnId',trn.id,'timestamp',stamp,
      'fields',jsonb_build_object('client_id',bill.payment_code)));
  end if;

  if p_method not in ('CheckTransaction','CancelTransaction') then return '{"error":{"code":-32601,"message":"Unknown method"}}'; end if;
  select * into trn from public.mebella_paynet_transactions where transaction_id=p_txn and service_id=p_service for update;
  if not found then
    if p_method='CancelTransaction' then return '{"error":{"code":203,"message":"Transaction not found"}}'; end if;
    return jsonb_build_object('result',jsonb_build_object('providerTrnId',0,'timestamp',stamp,'transactionState',3));
  end if;
  if p_method='CancelTransaction' then
    if trn.cancelled_at is not null then return '{"error":{"code":202,"message":"Already cancelled"}}'; end if;
    update public.mebella_paynet_transactions set cancelled_at=statement_timestamp() where id=trn.id returning * into trn;
  end if;
  return jsonb_build_object('result',jsonb_build_object('providerTrnId',trn.id,
    'timestamp',to_char(coalesce(trn.cancelled_at,trn.paid_at),'YYYY-MM-DD HH24:MI:SS'),
    'transactionState',case when trn.cancelled_at is null then 1 else 2 end));
end;
$$;
revoke all on function public.mebella_billing_session(uuid,text),public.mebella_paynet_uws(text,integer,text,text,integer,timestamp,timestamp) from public,anon,authenticated;
grant execute on function public.mebella_billing_session(uuid,text),public.mebella_paynet_uws(text,integer,text,text,integer,timestamp,timestamp) to service_role;
