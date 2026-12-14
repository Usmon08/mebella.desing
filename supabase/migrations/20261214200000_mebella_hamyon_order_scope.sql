-- Qualify payment order columns to avoid PL/pgSQL OUT parameter ambiguity.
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
  if (select count(*) from public.mebella_payment_orders o
      where o.user_id=v_user and o.created_at>now()-interval '15 minutes') >= 5 then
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

