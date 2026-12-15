-- Reduce the account trial to 3 days and add server-enforced photo analysis quotas and token purchases.
create or replace function public.mebella_access_status()
returns table (
  trial_ends_at timestamptz,
  subscription_ends_at timestamptz,
  server_now timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select u.created_at + interval '3 days', s.ends_at, now()
  from auth.users u
  left join public.mebella_subscriptions s on s.user_id = u.id
  where u.id = (select auth.uid())
$$;

create or replace function public.mebella_has_access()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    left join public.mebella_subscriptions s on s.user_id = u.id
    where u.id = (select auth.uid())
      and (u.created_at + interval '3 days' > now() or s.ends_at > now())
  )
$$;

alter policy "Read own furniture projects"
  on public.mebella_projects
  using ((select auth.uid()) = owner_id and (select public.mebella_has_access()));
alter policy "Create own furniture projects"
  on public.mebella_projects
  with check ((select auth.uid()) = owner_id and (select public.mebella_has_access()));
alter policy "Update own furniture projects"
  on public.mebella_projects
  using ((select auth.uid()) = owner_id and (select public.mebella_has_access()))
  with check ((select auth.uid()) = owner_id and (select public.mebella_has_access()));

create table if not exists public.mebella_photo_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
alter table public.mebella_photo_tokens enable row level security;
revoke all on public.mebella_photo_tokens from public, anon, authenticated;
grant select on public.mebella_photo_tokens to authenticated;
drop policy if exists "Read own photo token balance" on public.mebella_photo_tokens;
create policy "Read own photo token balance" on public.mebella_photo_tokens
  for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.mebella_photo_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('trial','subscription','token')),
  status text not null default 'pending' check (status in ('pending','succeeded','released')),
  created_at timestamptz not null default now(),
  finalized_at timestamptz
);
create index if not exists mebella_photo_usage_user_source_time_idx
  on public.mebella_photo_usage(user_id,source,created_at desc);
alter table public.mebella_photo_usage enable row level security;
revoke all on public.mebella_photo_usage from public, anon, authenticated;

create table if not exists public.mebella_photo_token_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_code text not null check (pack_code in ('photo_1','photo_5','photo_10')),
  token_count integer not null check (token_count in (1,5,10)),
  amount_uzs integer not null check (amount_uzs in (4990,20990,34990)),
  status text not null default 'pending' check (status in ('pending','paid','cancelled','failed','expired')),
  provider_payment_id text unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '5 minutes'),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists mebella_photo_token_orders_user_time_idx
  on public.mebella_photo_token_orders(user_id,created_at desc);
create index if not exists mebella_photo_token_orders_pending_amount_idx
  on public.mebella_photo_token_orders(amount_uzs) where status='pending';
alter table public.mebella_photo_token_orders enable row level security;
revoke all on public.mebella_photo_token_orders from public, anon, authenticated;
grant select on public.mebella_photo_token_orders to authenticated;
drop policy if exists "Read own photo token orders" on public.mebella_photo_token_orders;
create policy "Read own photo token orders" on public.mebella_photo_token_orders
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.mebella_photo_usage_status()
returns table (
  trial_remaining integer,
  monthly_remaining integer,
  token_balance integer,
  trial_active boolean,
  subscription_active boolean,
  server_now timestamptz
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_created timestamptz;
  v_trial_end timestamptz;
  v_sub_end timestamptz;
  v_trial_used integer := 0;
  v_monthly_used integer := 0;
  v_tokens integer := 0;
begin
  if v_user is null then raise exception 'Kirish talab qilinadi'; end if;
  select u.created_at, u.created_at+interval '3 days', s.ends_at
    into v_created,v_trial_end,v_sub_end
  from auth.users u left join public.mebella_subscriptions s on s.user_id=u.id
  where u.id=v_user;
  if not found then raise exception 'Hisob topilmadi'; end if;
  select count(*)::integer into v_trial_used from public.mebella_photo_usage
    where user_id=v_user and source='trial' and status in ('pending','succeeded');
  select count(*)::integer into v_monthly_used from public.mebella_photo_usage
    where user_id=v_user and source='subscription'
      and created_at>now()-interval '30 days' and status in ('pending','succeeded');
  select coalesce(t.balance,0) into v_tokens from public.mebella_photo_tokens t where t.user_id=v_user;
  return query select
    case when v_trial_end>now() then greatest(0,1-v_trial_used) else 0 end,
    case when v_sub_end>now() then greatest(0,5-v_monthly_used) else 0 end,
    coalesce(v_tokens,0),
    v_trial_end>now(),
    coalesce(v_sub_end>now(),false),
    now();
end
$$;
revoke all on function public.mebella_photo_usage_status() from public, anon;
grant execute on function public.mebella_photo_usage_status() to authenticated;

create or replace function public.mebella_photo_reserve()
returns table (reservation_id uuid, billing_source text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_trial_end timestamptz;
  v_sub_end timestamptz;
  v_trial_used integer;
  v_monthly_used integer;
  v_source text;
  v_balance integer;
  v_expired record;
  v_id uuid;
begin
  if v_user is null then raise exception 'Kirish talab qilinadi'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text,0));
  for v_expired in
    update public.mebella_photo_usage set status='released',finalized_at=now()
    where user_id=v_user and status='pending' and created_at<now()-interval '10 minutes'
    returning source
  loop
    if v_expired.source='token' then
      insert into public.mebella_photo_tokens(user_id,balance) values(v_user,1)
      on conflict(user_id) do update set balance=public.mebella_photo_tokens.balance+1,updated_at=now();
    end if;
  end loop;

  select u.created_at+interval '3 days',s.ends_at into v_trial_end,v_sub_end
    from auth.users u left join public.mebella_subscriptions s on s.user_id=u.id
    where u.id=v_user;
  if not found then raise exception 'Hisob topilmadi'; end if;
  if not (v_trial_end>now() or v_sub_end>now()) then raise exception 'Sinov muddati tugagan. Obuna talab qilinadi.'; end if;

  select count(*)::integer into v_trial_used from public.mebella_photo_usage
    where user_id=v_user and source='trial' and status in ('pending','succeeded');
  select count(*)::integer into v_monthly_used from public.mebella_photo_usage
    where user_id=v_user and source='subscription' and created_at>now()-interval '30 days'
      and status in ('pending','succeeded');
  if v_trial_end>now() and v_trial_used<1 then
    v_source:='trial';
  elsif v_sub_end>now() and v_monthly_used<5 then
    v_source:='subscription';
  elsif v_sub_end>now() then
    update public.mebella_photo_tokens set balance=balance-1,updated_at=now()
      where user_id=v_user and balance>0 returning balance into v_balance;
    if not found then raise exception 'Sinovdagi bitta bepul tahlil yoki oylik 5 ta limit tugadi. Token xarid qiling.'; end if;
    v_source:='token';
  else
    raise exception 'Sinovda suratdan loyiha faqat bir marta ishlaydi. Davom etish uchun obuna kerak.';
  end if;
  insert into public.mebella_photo_usage(user_id,source,status) values(v_user,v_source,'pending')
    returning id into v_id;
  return query select v_id,v_source;
end
$$;
revoke all on function public.mebella_photo_reserve() from public, anon;
grant execute on function public.mebella_photo_reserve() to authenticated;

create or replace function public.mebella_photo_finalize(p_secret text,p_reservation_id uuid,p_success boolean)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_use public.mebella_photo_usage%rowtype;
begin
  select secret into v_expected from mebella_private.payment_secrets where name='hamyon_rpc';
  if v_expected is null or p_secret is distinct from v_expected then raise exception 'Unauthorized'; end if;
  select * into v_use from public.mebella_photo_usage where id=p_reservation_id for update;
  if not found then raise exception 'Reservation not found'; end if;
  if v_use.status<>'pending' then return v_use.status; end if;
  if p_success then
    update public.mebella_photo_usage set status='succeeded',finalized_at=now() where id=p_reservation_id;
    return 'succeeded';
  end if;
  update public.mebella_photo_usage set status='released',finalized_at=now() where id=p_reservation_id;
  if v_use.source='token' then
    insert into public.mebella_photo_tokens(user_id,balance) values(v_use.user_id,1)
    on conflict(user_id) do update set balance=public.mebella_photo_tokens.balance+1,updated_at=now();
  end if;
  return 'released';
end
$$;
revoke all on function public.mebella_photo_finalize(text,uuid,boolean) from public, authenticated;
grant execute on function public.mebella_photo_finalize(text,uuid,boolean) to anon, service_role;

create or replace function public.mebella_create_photo_token_order(p_pack_code text)
returns table(order_id uuid,amount_uzs integer,token_count integer,expires_at timestamptz)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_count integer;
  v_amount integer;
  v_id uuid;
begin
  if v_user is null then raise exception 'Kirish talab qilinadi'; end if;
  if not exists(select 1 from public.mebella_subscriptions s where s.user_id=v_user and s.ends_at>now()) then
    raise exception 'Token paketini xarid qilish uchun faol obuna kerak.';
  end if;
  case p_pack_code
    when 'photo_1' then v_count:=1;v_amount:=4990;
    when 'photo_5' then v_count:=5;v_amount:=20990;
    when 'photo_10' then v_count:=10;v_amount:=34990;
    else raise exception 'Token paketi topilmadi';
  end case;
  perform pg_catalog.pg_advisory_xact_lock(78124444052);
  update public.mebella_photo_token_orders set status='expired',updated_at=now()
    where status='pending' and expires_at<now();
  if exists(select 1 from public.mebella_photo_token_orders
     where amount_uzs=v_amount and status='pending' and expires_at>now()) then
    raise exception 'Bu narxda boshqa to‘lov kutilmoqda. Birozdan keyin urinib ko‘ring.';
  end if;
  if (select count(*) from public.mebella_photo_token_orders
      where user_id=v_user and created_at>now()-interval '15 minutes')>=5 then
    raise exception 'To‘lov so‘rovlari ko‘p. Keyinroq qayta urinib ko‘ring.';
  end if;
  insert into public.mebella_photo_token_orders(user_id,pack_code,token_count,amount_uzs)
    values(v_user,p_pack_code,v_count,v_amount) returning id,public.mebella_photo_token_orders.expires_at into v_id,expires_at;
  return query select v_id,v_amount,v_count,public.mebella_photo_token_orders.expires_at
    from public.mebella_photo_token_orders where id=v_id;
end
$$;
revoke all on function public.mebella_create_photo_token_order(text) from public, anon;
grant execute on function public.mebella_create_photo_token_order(text) to authenticated;

create or replace function public.mebella_photo_attach_payment(p_secret text,p_order_id uuid,p_payment_id text,p_expires_at timestamptz default null)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare v_expected text;
begin
  select secret into v_expected from mebella_private.payment_secrets where name='hamyon_rpc';
  if v_expected is null or p_secret is distinct from v_expected then raise exception 'Unauthorized'; end if;
  update public.mebella_photo_token_orders set provider_payment_id=p_payment_id,
    expires_at=coalesce(p_expires_at,now()+interval '5 minutes'),updated_at=now()
    where id=p_order_id and status='pending' and p_payment_id is not null;
  if not found then raise exception 'Order not pending or invalid payment'; end if;
  return 'pending';
end
$$;
revoke all on function public.mebella_photo_attach_payment(text,uuid,text,timestamptz) from public, authenticated;
grant execute on function public.mebella_photo_attach_payment(text,uuid,text,timestamptz) to anon, service_role;

create or replace function public.mebella_photo_fail_order(p_secret text,p_order_id uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare v_expected text;
begin
  select secret into v_expected from mebella_private.payment_secrets where name='hamyon_rpc';
  if v_expected is null or p_secret is distinct from v_expected then raise exception 'Unauthorized'; end if;
  update public.mebella_photo_token_orders set status='failed',updated_at=now()
    where id=p_order_id and status='pending';
  return 'failed';
end
$$;
revoke all on function public.mebella_photo_fail_order(text,uuid) from public, authenticated;
grant execute on function public.mebella_photo_fail_order(text,uuid) to anon, service_role;

create or replace function public.mebella_photo_payment_event(
  p_secret text,p_order_id uuid,p_payment_id text,p_amount integer,p_status text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_order public.mebella_photo_token_orders%rowtype;
begin
  select secret into v_expected from mebella_private.payment_secrets where name='hamyon_rpc';
  if v_expected is null or p_secret is distinct from v_expected then raise exception 'Unauthorized'; end if;
  if p_status not in ('paid','cancel') or p_payment_id is null or length(p_payment_id)<3 then
    raise exception 'Invalid payment event';
  end if;
  select * into v_order from public.mebella_photo_token_orders
    where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.amount_uzs<>p_amount or
     (v_order.provider_payment_id is not null and v_order.provider_payment_id<>p_payment_id) then
    raise exception 'Payment does not match order';
  end if;
  if v_order.status='paid' then return 'paid'; end if;
  if p_status='cancel' then
    if v_order.status='pending' then
      update public.mebella_photo_token_orders set status='cancelled',updated_at=now() where id=p_order_id;
      return 'cancelled';
    end if;
    return v_order.status;
  end if;
  update public.mebella_photo_token_orders set status='paid',provider_payment_id=p_payment_id,
    paid_at=now(),updated_at=now() where id=p_order_id;
  insert into public.mebella_photo_tokens(user_id,balance) values(v_order.user_id,v_order.token_count)
  on conflict(user_id) do update set balance=public.mebella_photo_tokens.balance+excluded.balance,updated_at=now();
  return 'paid';
end
$$;
revoke all on function public.mebella_photo_payment_event(text,uuid,text,integer,text) from public, authenticated;
grant execute on function public.mebella_photo_payment_event(text,uuid,text,integer,text) to anon, service_role;
