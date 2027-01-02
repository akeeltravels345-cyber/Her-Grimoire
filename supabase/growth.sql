-- Growth tracking for the acquisition site and the app.
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- growth_events : anonymous funnel events (visit, quiz, app click, signup). No personal data.
-- growth_leads  : emails left on the quiz for moon notes.
-- growth_summary: aggregate counts for the /hq scoreboard, unlocked by a passcode.
-- The browser can only INSERT into the two tables. Nothing can be read back
-- with the public key except the aggregate summary, and only with the passcode.

create table if not exists public.growth_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (name in ('visit','tool_view','quiz_start','quiz_complete','lead','app_click','signup','secured','invite_share')),
  aid text check (aid is null or char_length(aid) <= 64),
  source text check (source is null or char_length(source) <= 60),
  medium text check (medium is null or char_length(medium) <= 60),
  campaign text check (campaign is null or char_length(campaign) <= 80),
  content text check (content is null or char_length(content) <= 80),
  ref text check (ref is null or char_length(ref) <= 40),
  referrer text check (referrer is null or char_length(referrer) <= 120),
  path text check (path is null or char_length(path) <= 120),
  meta jsonb check (meta is null or pg_column_size(meta) <= 2000)
);
create index if not exists growth_events_name_time_idx on public.growth_events (name, created_at desc);
create index if not exists growth_events_aid_idx on public.growth_events (aid);

create table if not exists public.growth_leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null check (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  profile text check (profile is null or char_length(profile) <= 8),
  answers jsonb check (answers is null or pg_column_size(answers) <= 4000),
  aid text check (aid is null or char_length(aid) <= 64),
  source text check (source is null or char_length(source) <= 60),
  medium text check (medium is null or char_length(medium) <= 60),
  campaign text check (campaign is null or char_length(campaign) <= 80),
  content text check (content is null or char_length(content) <= 80),
  ref text check (ref is null or char_length(ref) <= 40),
  unsubscribed_at timestamptz
);
create unique index if not exists growth_leads_email_uidx on public.growth_leads (lower(email));

create table if not exists public.growth_config (
  id int primary key default 1 check (id = 1),
  hq_key text not null
);

alter table public.growth_events enable row level security;
alter table public.growth_leads enable row level security;
alter table public.growth_config enable row level security;

drop policy if exists "growth_events: insert" on public.growth_events;
create policy "growth_events: insert" on public.growth_events for insert to anon, authenticated with check (true);
drop policy if exists "growth_leads: insert" on public.growth_leads;
create policy "growth_leads: insert" on public.growth_leads for insert to anon, authenticated with check (true);
-- growth_config has no policies: only the dashboard (service role) and the function below can read it.

grant insert on public.growth_events, public.growth_leads to anon, authenticated;

create or replace function public.growth_summary(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ok boolean;
  result jsonb;
begin
  select exists (select 1 from growth_config where hq_key = p_key and char_length(p_key) >= 12) into ok;
  if not ok then
    perform pg_sleep(1);
    return null;
  end if;

  select jsonb_build_object(
    'totals', jsonb_build_object(
      'signups', (select count(distinct coalesce(aid, id::text)) from growth_events where name = 'signup'),
      'leads', (select count(*) from growth_leads),
      'accounts', (select count(*) from auth.users),
      'accounts_secured', (select count(*) from auth.users where email is not null)
    ),
    'last7', jsonb_build_object(
      'signups', (select count(distinct coalesce(aid, id::text)) from growth_events where name = 'signup' and created_at > now() - interval '7 days'),
      'leads', (select count(*) from growth_leads where created_at > now() - interval '7 days')
    ),
    'last30', (
      select jsonb_build_object(
        'visitors', count(distinct aid) filter (where name in ('visit','tool_view')),
        'app_clicks', count(distinct aid) filter (where name = 'app_click'),
        'signups', count(distinct coalesce(aid, id::text)) filter (where name = 'signup'),
        'secured', count(distinct coalesce(aid, id::text)) filter (where name = 'secured'),
        'quiz_starts', count(distinct aid) filter (where name = 'quiz_start'),
        'quiz_completes', count(distinct aid) filter (where name = 'quiz_complete'),
        'leads', count(distinct aid) filter (where name = 'lead')
      ) from growth_events where created_at > now() - interval '30 days'
    ),
    'by_source', coalesce((
      select jsonb_agg(x order by x.leads desc, x.signups desc, x.visitors desc) from (
        select coalesce(source, 'unknown') as source,
               count(distinct aid) filter (where name in ('visit','tool_view')) as visitors,
               count(distinct coalesce(aid, id::text)) filter (where name = 'signup') as signups,
               count(distinct aid) filter (where name = 'lead') as leads
        from growth_events group by 1 order by 4 desc, 3 desc, 2 desc limit 25
      ) x), '[]'::jsonb),
    'referred', (select count(*) from growth_leads where ref is not null),
    'by_path', coalesce((
      select jsonb_agg(x order by x.visitors desc) from (
        select path,
               count(distinct aid) filter (where name in ('visit','tool_view')) as visitors,
               count(distinct aid) filter (where name = 'app_click') as app_clicks
        from growth_events where path is not null and created_at > now() - interval '30 days'
        group by 1 order by 2 desc limit 20
      ) x), '[]'::jsonb),
    'by_day', coalesce((
      select jsonb_agg(x order by x.day desc) from (
        select to_char(d.day, 'YYYY-MM-DD') as day,
               (select count(distinct aid) from growth_events e where e.name in ('visit','tool_view') and e.created_at >= d.day and e.created_at < d.day + interval '1 day') as visitors,
               (select count(distinct coalesce(aid, id::text)) from growth_events e where e.name = 'signup' and e.created_at >= d.day and e.created_at < d.day + interval '1 day') as signups,
               (select count(*) from growth_leads l where l.created_at >= d.day and l.created_at < d.day + interval '1 day') as leads
        from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') as d(day)
      ) x), '[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function public.growth_summary(text) from public;
grant execute on function public.growth_summary(text) to anon, authenticated;
