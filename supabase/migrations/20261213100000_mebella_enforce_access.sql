create function public.mebella_has_access()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    left join public.mebella_subscriptions s on s.user_id = u.id
    where u.id = (select auth.uid())
      and (
        u.created_at + interval '7 days' > now()
        or s.ends_at > now()
      )
  )
$$;

revoke all on function public.mebella_has_access() from public, anon;
grant execute on function public.mebella_has_access() to authenticated;

alter policy "Read own furniture projects"
  on public.mebella_projects
  using ((select auth.uid()) = owner_id and (select public.mebella_has_access()));

alter policy "Create own furniture projects"
  on public.mebella_projects
  with check ((select auth.uid()) = owner_id and (select public.mebella_has_access()));

alter policy "Update own furniture projects"
  on public.mebella_projects
  using ((select auth.uid()) = owner_id and (select public.mebella_has_access()))
  with check ((select auth.uid()) = owner_id and (select public.mebella_has_access()));
