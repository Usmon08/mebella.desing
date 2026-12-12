create table public.mebella_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

create index mebella_projects_owner_updated_idx
  on public.mebella_projects (owner_id, updated_at desc);

alter table public.mebella_projects enable row level security;
revoke all on public.mebella_projects from public, anon, authenticated;
grant select, insert, update on public.mebella_projects to authenticated;

create policy "Read own furniture projects"
  on public.mebella_projects for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Create own furniture projects"
  on public.mebella_projects for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Update own furniture projects"
  on public.mebella_projects for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
