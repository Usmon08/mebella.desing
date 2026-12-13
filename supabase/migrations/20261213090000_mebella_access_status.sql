create table public.mebella_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ends_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.mebella_subscriptions enable row level security;
revoke all on public.mebella_subscriptions from public, anon, authenticated;
grant select on public.mebella_subscriptions to authenticated;

create policy "Read own subscription deadline"
  on public.mebella_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.mebella_access_status()
returns table (
  trial_ends_at timestamptz,
  subscription_ends_at timestamptz,
  server_now timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select u.created_at + interval '7 days', s.ends_at, now()
  from auth.users u
  left join public.mebella_subscriptions s on s.user_id = u.id
  where u.id = (select auth.uid())
$$;

revoke all on function public.mebella_access_status() from public, anon;
grant execute on function public.mebella_access_status() to authenticated;
