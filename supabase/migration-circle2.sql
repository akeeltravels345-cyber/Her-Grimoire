-- Circle 2.0 (The Circle.dc.html redesign) — run in the Supabase SQL editor.

-- ── Profiles: identity + personalisation ────────────────────────────────────
alter table profiles add column if not exists dob date;
alter table profiles add column if not exists country text not null default '';
alter table profiles add column if not exists gender text not null default '';
alter table profiles add column if not exists accent_color text not null default '';
alter table profiles add column if not exists intention text not null default '';
alter table profiles add column if not exists path text[] not null default '{}';
alter table profiles add column if not exists pinned_post_id uuid;

-- ── Posts: topics + edit marker ──────────────────────────────────────────────
alter table posts add column if not exists topic text;
alter table posts add column if not exists edited boolean not null default false;

-- ── Friends (instant, one row per direction) ─────────────────────────────────
create table if not exists friends (
  user_id uuid not null references profiles(id) on delete cascade,
  friend_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);
alter table friends enable row level security;
create policy "friends read" on friends for select to authenticated using (true);
create policy "friends manage own" on friends for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Notifications + triggers ─────────────────────────────────────────────────
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  kind text not null,          -- candle | comment | friend | challenge_join
  subject_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
alter table notifications enable row level security;
create policy "notifications own read" on notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications own update" on notifications for update to authenticated using (user_id = auth.uid());

create or replace function notify_candle() returns trigger security definer language plpgsql as $$
declare author uuid;
begin
  select author_id into author from posts where id = new.post_id;
  if author is not null and author <> new.user_id then
    insert into notifications (user_id, actor_id, kind, subject_id) values (author, new.user_id, 'candle', new.post_id);
  end if;
  return new;
end $$;
drop trigger if exists candles_notify on candles;
create trigger candles_notify after insert on candles for each row execute function notify_candle();

create or replace function notify_comment() returns trigger security definer language plpgsql as $$
declare author uuid;
begin
  select author_id into author from posts where id = new.post_id;
  if author is not null and author <> new.author_id then
    insert into notifications (user_id, actor_id, kind, subject_id) values (author, new.author_id, 'comment', new.post_id);
  end if;
  return new;
end $$;
drop trigger if exists comments_notify on comments;
create trigger comments_notify after insert on comments for each row execute function notify_comment();

create or replace function notify_friend() returns trigger security definer language plpgsql as $$
begin
  if new.friend_id <> new.user_id then
    insert into notifications (user_id, actor_id, kind) values (new.friend_id, new.user_id, 'friend');
  end if;
  return new;
end $$;
drop trigger if exists friends_notify on friends;
create trigger friends_notify after insert on friends for each row execute function notify_friend();

-- ── Challenges 2.0: duration, instructions, media, check-ins, reflections ───
alter table challenges add column if not exists duration_days int not null default 7;
alter table challenges add column if not exists instructions text not null default '';
alter table challenges add column if not exists instruction_type text not null default 'text'; -- text | audio | video
alter table challenges add column if not exists media_url text;

create table if not exists challenge_checkins (
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  day int not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (challenge_id, user_id, day)
);
alter table challenge_checkins enable row level security;
create policy "checkins read" on challenge_checkins for select to authenticated using (true);
create policy "checkins manage own" on challenge_checkins for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists challenge_reflections (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  text text not null,
  shared boolean not null default false,
  is_final boolean not null default false,
  edited boolean not null default false,
  created_at timestamptz not null default now()
);
alter table challenge_reflections enable row level security;
create policy "reflections read" on challenge_reflections for select to authenticated
  using (shared or user_id = auth.uid());
create policy "reflections manage own" on challenge_reflections for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Feedback (report an issue / suggest a feature) ───────────────────────────
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('issue', 'idea')),
  text text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table feedback enable row level security;
create policy "feedback insert own" on feedback for insert to authenticated with check (user_id = auth.uid());
create policy "feedback read" on feedback for select to authenticated using (user_id = auth.uid() or is_staff());
create policy "feedback staff update" on feedback for update to authenticated using (is_staff());

-- ── Challenge media bucket (keeper uploads audio/video instructions) ─────────
insert into storage.buckets (id, name, public) values ('challenge-media', 'challenge-media', true)
  on conflict (id) do nothing;
create policy "challenge media staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'challenge-media' and is_staff());
create policy "challenge media read" on storage.objects for select using (bucket_id = 'challenge-media');

-- ── Realtime for the new tables ───────────────────────────────────────────────
alter publication supabase_realtime add table friends;
alter publication supabase_realtime add table notifications;
alter publication supabase_realtime add table challenge_checkins;
alter publication supabase_realtime add table challenge_reflections;
