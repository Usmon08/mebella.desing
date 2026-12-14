-- HamyonAPI subscriptions. Apply to the MEBELLA3D Supabase project only.
create schema if not exists mebella_private;
revoke all on schema mebella_private from public, anon, authenticated;

create table if not exists mebella_private.payment_secrets (
  name text primary key,
  secret text not null
);
revoke all on mebella_private.payment_secrets from public, anon, authenticated;
insert into mebella_private.payment_secrets(name,secret)
values ('hamyon_rpc', replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''))
on conflict (name) do nothing;

create table if not exists public.mebella_plans (
  code text primary key,
  title text not null,
  duration_days integer not null check (duration_days between 1 and 3660),
  amount_uzs integer not null check (amount_uzs between 1000 and 100000000),
  enabled boolean not null default true
);
insert into public.mebella_plans(code,title,duration_days,amount_uzs,enabled)
values ('month30','30 kunlik obuna',30,100000,true),
       ('year365','365 kunlik obuna',365,990000,true)
on conflict (code) do update set
  title=excluded.title, duration_days=excluded.duration_days,
  amount_uzs=excluded.amount_uzs, enabled=excluded.enabled;
alter table public.mebella_plans enable row level security;
revoke all on public.mebella_plans from public, anon, authenticated;
grant select on public.mebella_plans to authenticated;
create policy "Authenticated users see enabled plans"
  on public.mebella_plans for select to authenticated using (enabled);

create table if not exists public.mebella_payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null references public.mebella_plans(code),
  duration_days integer not null check (duration_days between 1 and 3660),
  base_amount_uzs integer not null check (base_amount_uzs > 0),
  amount_uzs integer not null check (amount_uzs > 0),
  status text not null default 'creating'
    check (status in ('creating','pending','paid','cancelled','expired','failed')),
  provider_payment_id text unique,
  destination_card text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  updated_at timestamptz not null default now(),
  paid_at timestamptz
);
create unique index if not exists mebella_active_amount_unique
  on public.mebella_payment_orders(amount_uzs)
  where status in ('creating','pending');
create index if not exists mebella_orders_user_created
  on public.mebella_payment_orders(user_id,created_at desc);
alter table public.mebella_payment_orders enable row level security;
revoke all on public.mebella_payment_orders from public, anon, authenticated;
grant select on public.mebella_payment_orders to authenticated;
create policy "Users read own payment orders"
  on public.mebella_payment_orders for select to authenticated
  using ((select auth.uid())=user_id);

create or replace function public.mebella_create_payment_order(p_plan_code text)
returns table(order_id uuid, amount_uzs integer, expires_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_plan public.mebella_plans%rowtype;
  v_offset integer;
  v_id uuid;
  v_amount integer;
  v_expires timestamptz;
begin
  if v_user is null then raise exception 'Kirish talab qilinadi'; end if;
  select * into v_plan from public.mebella_plans where code=p_plan_code and enabled;
  if not found then raise exception 'Tarif topilmadi'; end if;

  -- Hamyon distinguishes concurrent payments by exact amount in one shop.
  perform pg_catalog.pg_advisory_xact_lock(78124444051);
  update public.mebella_payment_orders o
    set status='expired',updated_at=now()
    where o.status in ('creating','pending') and o.expires_at < now();
  if exists(select 1 from public.mebella_payment_orders o
            where o.user_id=v_user and o.status in ('creating','pending')) then
    raise exception 'Oldingi to‘lov hali kutilmoqda. 5 daqiqadan keyin qayta urinib ko‘ring';
  end if;
  if (select count(*) from public.mebella_payment_orders
      where user_id=v_user and created_at>now()-interval '15 minutes') >= 5 then
    raise exception 'So‘rovlar ko‘p. Keyinroq qayta urinib ko‘ring';
  end if;
  for v_offset in 0..99 loop
    v_amount := v_plan.amount_uzs + v_offset;
    if not exists(select 1 from public.mebella_payment_orders o
                  where o.amount_uzs=v_amount and o.status in ('creating','pending')) then
      insert into public.mebella_payment_orders
        (user_id,plan_code,duration_days,base_amount_uzs,amount_uzs)
      values (v_user,v_plan.code,v_plan.duration_days,v_plan.amount_uzs,v_amount)
      returning id,public.mebella_payment_orders.expires_at into v_id,v_expires;
      return query select v_id,v_amount,v_expires;
      return;
    end if;
  end loop;
  raise exception 'Hozir to‘lov summalari band. Keyinroq qayta urinib ko‘ring';
end
$$;
revoke all on function public.mebella_create_payment_order(text) from public,anon,authenticated;
grant execute on function public.mebella_create_payment_order(text) to authenticated;

create or replace function public.mebella_payment_event(
  p_secret text,
  p_order_id uuid,
  p_payment_id text,
  p_amount integer,
  p_event text,
  p_card text default null
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_secret text;
  v_order public.mebella_payment_orders%rowtype;
begin
  select secret into v_secret from mebella_private.payment_secrets where name='hamyon_rpc';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'Unauthorized payment event';
  end if;
  if p_event not in ('pending','paid','cancelled','failed') or
     p_payment_id is null or length(p_payment_id)<3 or length(p_payment_id)>200 then
    raise exception 'Invalid payment event';
  end if;
  select * into v_order from public.mebella_payment_orders
    where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.amount_uzs<>p_amount or
     (v_order.provider_payment_id is not null and v_order.provider_payment_id<>p_payment_id) then
    raise exception 'Payment does not match order';
  end if;
  if v_order.status='paid' then
    if p_event='paid' then return 'paid'; end if;
    return 'paid';
  end if;
  if v_order.status in ('cancelled','expired','failed') then
    return v_order.status;
  end if;
  if p_event='paid' then
    update public.mebella_payment_orders set
      status='paid',provider_payment_id=p_payment_id,
      destination_card=coalesce(left(p_card,40),destination_card),
      paid_at=now(),updated_at=now()
      where id=p_order_id;
    insert into public.mebella_subscriptions(user_id,ends_at)
      values (v_order.user_id,now()+pg_catalog.make_interval(days=>v_order.duration_days))
      on conflict (user_id) do update set
        ends_at=greatest(public.mebella_subscriptions.ends_at,now())
          +pg_catalog.make_interval(days=>v_order.duration_days),
        updated_at=now();
    return 'paid';
  end if;
  update public.mebella_payment_orders set
    status=p_event,provider_payment_id=p_payment_id,
    destination_card=coalesce(left(p_card,40),destination_card),
    updated_at=now()
    where id=p_order_id;
  return p_event;
end
$$;
revoke all on function public.mebella_payment_event(text,uuid,text,integer,text,text)
  from public,anon,authenticated;
grant execute on function public.mebella_payment_event(text,uuid,text,integer,text,text) to anon;
