create table public.mebella_ai_daily_usage (
  owner_id uuid not null references auth.users(id) on delete cascade,
  usage_day date not null,
  request_count integer not null default 0 check (request_count between 0 and 5),
  last_request_at timestamptz not null default '-infinity'::timestamptz,
  primary key(owner_id,usage_day)
);
create table public.mebella_ai_global_usage (
  usage_day date primary key,
  request_count integer not null default 0 check (request_count between 0 and 50)
);
alter table public.mebella_ai_daily_usage enable row level security;
alter table public.mebella_ai_global_usage enable row level security;
revoke all on public.mebella_ai_daily_usage from public,anon,authenticated;
revoke all on public.mebella_ai_global_usage from public,anon,authenticated;

create function public.mebella_claim_voice_ai()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  member uuid := (select auth.uid());
  today_utc date := (now() at time zone 'UTC')::date;
  used integer;
begin
  if member is null then raise exception 'Kirish talab qilinadi'; end if;
  if not (select public.mebella_has_access()) then raise exception 'Faol kirish huquqi talab qilinadi'; end if;
  insert into public.mebella_ai_daily_usage(owner_id,usage_day,request_count,last_request_at)
    values(member,today_utc,1,now())
    on conflict (owner_id,usage_day) do update
      set request_count=public.mebella_ai_daily_usage.request_count+1,
          last_request_at=now()
      where public.mebella_ai_daily_usage.request_count<5
        and public.mebella_ai_daily_usage.last_request_at<=now()-interval '30 seconds'
    returning request_count into used;
  if used is null then raise exception 'AI so‘rov limiti yoki 30 soniyalik tanaffus'; end if;
  used:=null;
  insert into public.mebella_ai_global_usage(usage_day,request_count)
    values(today_utc,1)
    on conflict (usage_day) do update
      set request_count=public.mebella_ai_global_usage.request_count+1
      where public.mebella_ai_global_usage.request_count<50
    returning request_count into used;
  if used is null then raise exception 'Bugungi umumiy bepul AI limiti tugadi'; end if;
  return used;
end;
$$;
revoke all on function public.mebella_claim_voice_ai() from public,anon,authenticated;
grant execute on function public.mebella_claim_voice_ai() to authenticated;
