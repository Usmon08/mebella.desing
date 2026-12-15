-- Route one HamyonAPI complete_url to either a subscription or photo-token order.
create or replace function public.mebella_hamyon_payment_event(
  p_secret text,
  p_order_id uuid,
  p_payment_id text,
  p_amount integer,
  p_status text,
  p_card text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_photo_order boolean;
  v_subscription_order boolean;
begin
  select secret into v_expected
  from mebella_private.payment_secrets
  where name='hamyon_rpc';

  if v_expected is null or p_secret is distinct from v_expected then
    raise exception 'Unauthorized payment event';
  end if;
  if p_status not in ('paid','cancel') or p_payment_id is null
     or length(p_payment_id)<3 or length(p_payment_id)>200 then
    raise exception 'Invalid payment event';
  end if;

  select exists(select 1 from public.mebella_photo_token_orders where id=p_order_id)
    into v_photo_order;
  select exists(select 1 from public.mebella_payment_orders where id=p_order_id)
    into v_subscription_order;

  if v_photo_order and v_subscription_order then
    raise exception 'Ambiguous payment order';
  elsif v_photo_order then
    return public.mebella_photo_payment_event(
      p_secret,p_order_id,p_payment_id,p_amount,p_status
    );
  end if;

  return public.mebella_payment_event(
    p_secret,
    p_order_id,
    p_payment_id,
    p_amount,
    case when p_status='cancel' then 'cancelled' else 'paid' end,
    p_card
  );
end
$$;

revoke all on function public.mebella_hamyon_payment_event(text,uuid,text,integer,text,text)
  from public, authenticated;
grant execute on function public.mebella_hamyon_payment_event(text,uuid,text,integer,text,text)
  to anon, service_role;
