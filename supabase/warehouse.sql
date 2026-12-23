create table public.mebella_warehouse (
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('materials','offcuts','hardware')),
  document jsonb not null check (jsonb_typeof(document) = 'object' and octet_length(document::text) <= 8388608),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (owner_id, kind)
);
alter table public.mebella_warehouse enable row level security;
revoke all on public.mebella_warehouse from anon;
grant select, insert, update on public.mebella_warehouse to authenticated;
create policy warehouse_select on public.mebella_warehouse for select to authenticated using ((select auth.uid()) = owner_id);
create policy warehouse_insert on public.mebella_warehouse for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy warehouse_update on public.mebella_warehouse for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create function public.mebella_save_warehouse(p_kind text, p_expected_revision bigint, p_document jsonb)
returns setof public.mebella_warehouse
language plpgsql security invoker set search_path = '' as $$
declare v_owner uuid := auth.uid(); v_row public.mebella_warehouse;
begin
  if v_owner is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_expected_revision is null or p_expected_revision < 0 then raise exception 'Invalid revision' using errcode = '22023'; end if;
  if p_expected_revision = 0 then
    insert into public.mebella_warehouse(owner_id,kind,document)
    values(v_owner,p_kind,p_document)
    on conflict (owner_id,kind) do nothing returning * into v_row;
  else
    update public.mebella_warehouse set document=p_document,revision=revision+1,updated_at=now()
    where owner_id=v_owner and kind=p_kind and revision=p_expected_revision returning * into v_row;
  end if;
  if v_row.owner_id is null then raise exception 'WAREHOUSE_CONFLICT' using errcode = 'P0001'; end if;
  return next v_row;
end;
$$;
revoke all on function public.mebella_save_warehouse(text,bigint,jsonb) from public,anon;
grant execute on function public.mebella_save_warehouse(text,bigint,jsonb) to authenticated;
