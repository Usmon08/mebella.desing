-- Immutable private approved release archives; never touches existing browser backups.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('mebella-production-releases','mebella-production-releases',false,16777216,array['application/zip'])
on conflict (id) do nothing;
create table if not exists public.mebella_production_releases (
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 release_id uuid not null,
 job_id uuid not null,
 document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=4194304),
 created_at timestamptz not null default now(),
 primary key(owner_id,release_id)
);
create index if not exists mebella_production_releases_owner_job on public.mebella_production_releases(owner_id,job_id);
alter table public.mebella_production_releases enable row level security;
revoke all on public.mebella_production_releases from public,anon,authenticated;
grant select,insert on public.mebella_production_releases to authenticated;
create policy "Read own approved releases" on public.mebella_production_releases for select to authenticated using ((select auth.uid())=owner_id and (select public.mebella_has_access()));
create policy "Create own approved releases" on public.mebella_production_releases for insert to authenticated with check ((select auth.uid())=owner_id and (select public.mebella_has_access()));
create policy "Read own private release ZIP" on storage.objects for select to authenticated using (
 bucket_id='mebella-production-releases' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.mebella_has_access())
);
create policy "Upload own private release ZIP" on storage.objects for insert to authenticated with check (
 bucket_id='mebella-production-releases' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.mebella_has_access())
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.zip$'
);
