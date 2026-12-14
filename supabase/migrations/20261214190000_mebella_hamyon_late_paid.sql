-- A signed paid callback can arrive after the five-minute local expiry.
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
  if v_order.status in ('cancelled','failed') or
     (v_order.status='expired' and p_event<>'paid') then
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
