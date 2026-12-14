-- ── Native push for The Circle ──────────────────────────────────────────────
-- Run once in the Supabase SQL editor. Postgres sends pushes to Expo's push
-- service via pg_net whenever a notification row is created, plus a daily
-- "Today's question" nudge via pg_cron. No server to host.

create extension if not exists pg_net;
create extension if not exists pg_cron;

alter table profiles add column if not exists push_token text;
alter table profiles add column if not exists push_platform text;
alter table profiles add column if not exists push_enabled boolean not null default true;

-- Send one push to one Expo token
create or replace function circle_send_push(p_token text, p_title text, p_body text, p_data jsonb)
returns void language plpgsql security definer as $$
begin
  if p_token is null or p_token = '' then return; end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb,
    body := jsonb_build_object(
      'to', p_token, 'title', p_title, 'body', p_body, 'data', p_data,
      'sound', 'default', 'channelId', 'circle', 'priority', 'high'
    )
  );
end $$;

-- Trigger: notifications insert → push to the recipient
create or replace function circle_push_on_notification() returns trigger
language plpgsql security definer as $$
declare
  tok text; enabled boolean; actor text; ptitle text; pbody text; purl text;
begin
  select push_token, push_enabled into tok, enabled from profiles where id = new.user_id;
  if tok is null or not enabled then return new; end if;
  select coalesce(nullif(display_name, ''), 'A sister') into actor from profiles where id = new.actor_id;

  if new.kind = 'candle' then
    ptitle := 'A candle was lit for you 🕯';
    pbody  := actor || ' lit a candle on your post.';
    purl   := '/circle-post/' || new.subject_id;
  elsif new.kind = 'comment' then
    ptitle := 'A reply from ' || actor;
    pbody  := actor || ' replied to your post.';
    purl   := '/circle-post/' || new.subject_id;
  elsif new.kind = 'friend' then
    ptitle := 'New friend in the circle';
    pbody  := actor || ' added you as a friend.';
    purl   := '/circle-profile/' || new.actor_id;
  else
    ptitle := 'The Circle';
    pbody  := 'Something new is waiting for you.';
    purl   := '/community';
  end if;

  perform circle_send_push(tok, ptitle, pbody, jsonb_build_object('url', purl, 'kind', new.kind));
  return new;
end $$;
drop trigger if exists notifications_push on notifications;
create trigger notifications_push after insert on notifications for each row execute function circle_push_on_notification();

-- Daily nudge: today's question to everyone, 9:00 Cayman (14:00 UTC)
create or replace function circle_push_daily_prompt() returns void
language plpgsql security definer as $$
declare q text; r record;
begin
  select text into q from prompts where show_on = (now() at time zone 'America/Cayman')::date;
  if q is null then return; end if;
  for r in select push_token from profiles where push_token is not null and push_enabled loop
    perform circle_send_push(r.push_token, 'Today''s question ✦', q, '{"url":"/community"}'::jsonb);
  end loop;
end $$;
select cron.unschedule('circle-daily-prompt') where exists (select 1 from cron.job where jobname = 'circle-daily-prompt');
select cron.schedule('circle-daily-prompt', '0 14 * * *', $$select circle_push_daily_prompt()$$);

-- Members may switch pushes off from Settings
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'profiles push self') then
    create policy "profiles push self" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
  end if;
end $$;
