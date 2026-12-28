-- Private account-scoped auxiliary documents. Existing project and inventory tables are unchanged.
create table if not exists public.mebella_account_documents (
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  document_key text not null check (
    document_key in ('module-groups','drill-templates','cabinet-presets','rail-defaults')
    or document_key ~ '^business:[a-zA-Z0-9_-]{1,100}$'
  ),
  revision integer not null default 1 check (revision > 0),
  document jsonb not null check (jsonb_typeof(document) in ('array','object') and octet_length(document::text) <= 2097152),
  updated_at timestamptz not null default now(),
  primary key(owner_id,document_key)
);
alter table public.mebella_account_documents enable row level security;
revoke all on public.mebella_account_documents from public,anon,authenticated;
grant select,insert,update on public.mebella_account_documents to authenticated;
create policy "Read own account documents" on public.mebella_account_documents for select to authenticated using ((select auth.uid())=owner_id and (select public.mebella_has_access()));
create policy "Insert own account documents" on public.mebella_account_documents for insert to authenticated with check ((select auth.uid())=owner_id and revision=1 and (select public.mebella_has_access()));
create policy "Update own account documents" on public.mebella_account_documents for update to authenticated using ((select auth.uid())=owner_id and (select public.mebella_has_access())) with check ((select auth.uid())=owner_id and (select public.mebella_has_access()));

-- Durable per-account minute limit for the AI assistant. No direct client writes.
create table if not exists public.mebella_assistant_rate (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  request_count integer not null check (request_count between 1 and 12)
);
alter table public.mebella_assistant_rate enable row level security;
revoke all on public.mebella_assistant_rate from public,anon,authenticated;
create or replace function public.mebella_claim_assistant_request()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  stamp timestamptz := statement_timestamp();
  claimed integer;
begin
  if uid is null or not public.mebella_has_access() then return false; end if;
  insert into public.mebella_assistant_rate as rate(owner_id,window_start,request_count)
    values(uid,stamp,1)
  on conflict (owner_id) do update set
    window_start=case when rate.window_start <= stamp-interval '1 minute' then stamp else rate.window_start end,
    request_count=case when rate.window_start <= stamp-interval '1 minute' then 1 else rate.request_count+1 end
  where rate.window_start <= stamp-interval '1 minute' or rate.request_count < 12
  returning request_count into claimed;
  return claimed is not null;
end $$;
revoke all on function public.mebella_claim_assistant_request() from public,anon;
grant execute on function public.mebella_claim_assistant_request() to authenticated;
