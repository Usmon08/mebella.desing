create table public.mebella_shared_projects (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_key uuid not null,
  project_name text not null check (char_length(btrim(project_name)) between 1 and 160),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=6291456),
  price_uzs bigint not null default 0 check (price_uzs>=0),
  status text not null default 'pending' check (status in ('pending','approved','changes_requested','revoked')),
  response_note text not null default '',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  expires_at timestamptz not null default (now()+interval '30 days')
);
create index mebella_shared_projects_owner_idx on public.mebella_shared_projects(owner_id,project_key,created_at desc);
alter table public.mebella_shared_projects enable row level security;
revoke all on public.mebella_shared_projects from public,anon,authenticated;
grant select on public.mebella_shared_projects to authenticated;
create policy "Owners can read client share status" on public.mebella_shared_projects
  for select to authenticated using ((select auth.uid())=owner_id);

create or replace function public.mebella_create_client_share(
  p_project_key uuid,p_project_name text,p_snapshot jsonb,p_price_uzs bigint default 0
)
returns table(share_id uuid,share_token uuid,expires_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_user uuid := (select auth.uid()); v_id uuid; v_token uuid; v_expires timestamptz;
begin
  if v_user is null then raise exception 'Kirish talab qilinadi'; end if;
  if not public.mebella_has_access() then raise exception 'Faol sinov yoki obuna talab qilinadi'; end if;
  if p_project_key is null then raise exception 'Loyiha kaliti noto‘g‘ri'; end if;
  if p_project_name is null or char_length(btrim(p_project_name)) not between 1 and 160 then raise exception 'Loyiha nomi noto‘g‘ri'; end if;
  if p_snapshot is null or jsonb_typeof(p_snapshot)<>'object' or octet_length(p_snapshot::text)>6291456 then raise exception '3D loyiha hajmi yoki formati noto‘g‘ri'; end if;
  if coalesce(p_price_uzs,0)<0 then raise exception 'Narx noto‘g‘ri'; end if;
  if (select count(*) from public.mebella_shared_projects s where s.owner_id=v_user and s.created_at>now()-interval '15 minutes')>=5 then
    raise exception 'Ulash havolalari ko‘p yaratildi. 15 daqiqadan keyin qayta urinib ko‘ring';
  end if;
  insert into public.mebella_shared_projects(owner_id,project_key,project_name,snapshot,price_uzs)
    values(v_user,p_project_key,btrim(p_project_name),p_snapshot,coalesce(p_price_uzs,0))
    returning id,token,mebella_shared_projects.expires_at into v_id,v_token,v_expires;
  return query select v_id,v_token,v_expires;
end
$$;

create or replace function public.mebella_list_client_shares(p_project_key uuid)
returns table(share_id uuid,share_token uuid,status text,response_note text,expires_at timestamptz,created_at timestamptz)
language sql stable security definer set search_path=''
as $$
  select s.id,s.token,s.status,s.response_note,s.expires_at,s.created_at
  from public.mebella_shared_projects s
  where s.owner_id=(select auth.uid()) and s.project_key=p_project_key
  order by s.created_at desc limit 1
$$;

create or replace function public.mebella_revoke_client_share(p_share_id uuid)
returns text
language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'Kirish talab qilinadi'; end if;
  update public.mebella_shared_projects set status='revoked',responded_at=now()
    where id=p_share_id and owner_id=(select auth.uid()) and status<>'revoked'
    returning id into v_id;
  if v_id is null then raise exception 'Havola topilmadi yoki bekor qilingan'; end if;
  return 'revoked';
end
$$;

create or replace function public.mebella_get_client_share(p_token uuid)
returns table(project_name text,snapshot jsonb,price_uzs bigint,status text,response_note text,expires_at timestamptz)
language sql stable security definer set search_path=''
as $$
  select s.project_name,s.snapshot,s.price_uzs,s.status,s.response_note,s.expires_at
  from public.mebella_shared_projects s
  where s.token=p_token and s.expires_at>now() and s.status<>'revoked'
$$;

create or replace function public.mebella_respond_to_client_share(p_token uuid,p_action text,p_note text default '')
returns text
language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
  if p_action not in ('approved','changes_requested') then raise exception 'Javob holati noto‘g‘ri'; end if;
  if length(coalesce(p_note,''))>500 then raise exception 'Izoh 500 belgidan oshmasin'; end if;
  update public.mebella_shared_projects set status=p_action,response_note=btrim(coalesce(p_note,'')),responded_at=now()
    where token=p_token and expires_at>now() and status='pending' returning id into v_id;
  if v_id is null then raise exception 'Havola muddati tugagan yoki mijoz javobi avval yuborilgan'; end if;
  return p_action;
end
$$;

revoke all on function public.mebella_create_client_share(uuid,text,jsonb,bigint) from public,anon;
grant execute on function public.mebella_create_client_share(uuid,text,jsonb,bigint) to authenticated;
revoke all on function public.mebella_list_client_shares(uuid) from public,anon;
grant execute on function public.mebella_list_client_shares(uuid) to authenticated;
revoke all on function public.mebella_revoke_client_share(uuid) from public,anon;
grant execute on function public.mebella_revoke_client_share(uuid) to authenticated;
revoke all on function public.mebella_get_client_share(uuid) from public;
grant execute on function public.mebella_get_client_share(uuid) to anon,authenticated;
revoke all on function public.mebella_respond_to_client_share(uuid,text,text) from public;
grant execute on function public.mebella_respond_to_client_share(uuid,text,text) to anon,authenticated;

