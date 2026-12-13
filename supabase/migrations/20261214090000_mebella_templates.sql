-- Free community template exchange. Paid listings require a payment provider and are intentionally unavailable.
create table if not exists public.mebella_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null default '' check (char_length(description)<=600),
  category text not null default 'Oshxona' check (category in ('Oshxona','Shkaf','TV zona','Boshqa')),
  document jsonb not null check (
    jsonb_typeof(document)='object'
    and document->>'format'='Mebel3D'
    and document->>'version'='2'
    and jsonb_typeof(document->'modules')='array'
    and jsonb_array_length(document->'modules') between 1 and 500
    and octet_length(document::text)<=1048576
  ),
  status text not null default 'published' check (status='published'),
  verified_at timestamptz,
  clone_count integer not null default 0 check (clone_count>=0),
  created_at timestamptz not null default now()
);
create index if not exists mebella_templates_created_idx on public.mebella_templates(created_at desc);
create index if not exists mebella_templates_owner_idx on public.mebella_templates(owner_id);
alter table public.mebella_templates enable row level security;
revoke all on public.mebella_templates from public, anon, authenticated;
grant select, insert, delete on public.mebella_templates to authenticated;
create policy "Authenticated users can browse templates"
 on public.mebella_templates for select to authenticated using (status='published');
create policy "Owners can publish free templates"
 on public.mebella_templates for insert to authenticated
 with check ((select auth.uid())=owner_id and verified_at is null and clone_count=0 and status='published');
create policy "Owners can remove their templates"
 on public.mebella_templates for delete to authenticated
 using ((select auth.uid())=owner_id);

create or replace function public.mebella_clone_template(template_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  listing public.mebella_templates%rowtype;
  copied public.mebella_projects%rowtype;
  copy_name text;
begin
  if current_user_id is null then raise exception 'Hisobga kiring'; end if;
  select * into listing from public.mebella_templates
    where id=template_id and status='published';
  if not found then raise exception 'Shablon topilmadi'; end if;
  copy_name := left(listing.title||' — nusxa',200);
  insert into public.mebella_projects(owner_id,name,document)
    values(current_user_id,copy_name,
      listing.document || jsonb_build_object(
        'jobId',gen_random_uuid()::text,
        'name',copy_name,
        'templateSourceId',listing.id::text
      ))
    returning * into copied;
  update public.mebella_templates set clone_count=clone_count+1 where id=listing.id;
  return jsonb_build_object(
    'id',copied.id,'owner_id',copied.owner_id,'revision',copied.revision,
    'name',copied.name,'document',copied.document
  );
end;
$$;
revoke all on function public.mebella_clone_template(uuid) from public, anon, authenticated;
grant execute on function public.mebella_clone_template(uuid) to authenticated;
