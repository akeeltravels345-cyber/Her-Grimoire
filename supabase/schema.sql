-- Grimoire Circle — v1 schema (docs/COMMUNITY-spec.md §4)
-- Run in the Supabase SQL editor. Idempotent-ish: safe on a fresh project.

-- ── Profiles ────────────────────────────────────────────────────────────────
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 2 and 32),
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  bio text default '' check (char_length(bio) <= 280),
  role text not null default 'member' check (role in ('member','keeper','admin')),
  spotlight_opt_in boolean not null default false,
  joined_at timestamptz not null default now()
);

-- ── Posts / comments / candles ──────────────────────────────────────────────
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 4000),
  image_urls text[] not null default '{}',
  is_question boolean not null default false,
  answered boolean not null default false,
  challenge_id uuid,
  anonymous boolean not null default false,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  removed_at timestamptz
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 2000),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);

create table if not exists candles (
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ── Challenges & events ─────────────────────────────────────────────────────
create table if not exists challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  emoji text not null default '✨',
  cover_url text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references profiles(id)
);
alter table posts
  add constraint posts_challenge_fk
  foreign key (challenge_id) references challenges(id) on delete set null;

create table if not exists challenge_members (
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (challenge_id, user_id)
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  emoji text not null default '🌕',
  cover_url text,
  starts_at timestamptz not null,
  location text not null default '',
  link text,
  created_by uuid references profiles(id)
);

create table if not exists event_rsvps (
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  status text not null check (status in ('going','interested')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ── Prompts, badges, safety ─────────────────────────────────────────────────
create table if not exists prompts (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  show_on date unique not null
);

create table if not exists badges (
  user_id uuid not null references profiles(id) on delete cascade,
  badge text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge)
);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  subject_type text not null check (subject_type in ('post','comment','profile')),
  subject_id uuid not null,
  reason text not null default '',
  status text not null default 'open' check (status in ('open','handled','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- ── Row-level security ──────────────────────────────────────────────────────
alter table profiles enable row level security;
alter table posts enable row level security;
alter table comments enable row level security;
alter table candles enable row level security;
alter table challenges enable row level security;
alter table challenge_members enable row level security;
alter table events enable row level security;
alter table event_rsvps enable row level security;
alter table prompts enable row level security;
alter table badges enable row level security;
alter table reports enable row level security;
alter table blocks enable row level security;

create or replace function is_staff() returns boolean language sql stable as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role in ('keeper','admin')
  );
$$;

-- Profiles: readable by all members; each member manages her own row.
create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles insert own" on profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on profiles for update to authenticated using (id = auth.uid());

-- Posts: visible unless removed or from someone you blocked; write your own.
create policy "posts read" on posts for select to authenticated using (
  removed_at is null
  and not exists (select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = posts.author_id)
);
create policy "posts insert own" on posts for insert to authenticated with check (author_id = auth.uid());
create policy "posts update own" on posts for update to authenticated using (author_id = auth.uid() or is_staff());

-- Comments mirror posts.
create policy "comments read" on comments for select to authenticated using (
  removed_at is null
  and not exists (select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = comments.author_id)
);
create policy "comments insert own" on comments for insert to authenticated with check (author_id = auth.uid());
create policy "comments update own" on comments for update to authenticated using (author_id = auth.uid() or is_staff());

-- Candles: read all, light/unlight your own.
create policy "candles read" on candles for select to authenticated using (true);
create policy "candles insert own" on candles for insert to authenticated with check (user_id = auth.uid());
create policy "candles delete own" on candles for delete to authenticated using (user_id = auth.uid());

-- Challenges & events: everyone reads; staff writes.
create policy "challenges read" on challenges for select to authenticated using (true);
create policy "challenges staff write" on challenges for all to authenticated using (is_staff()) with check (is_staff());
create policy "events read" on events for select to authenticated using (true);
create policy "events staff write" on events for all to authenticated using (is_staff()) with check (is_staff());

-- Joins & RSVPs: read all, manage your own.
create policy "challenge members read" on challenge_members for select to authenticated using (true);
create policy "challenge members manage own" on challenge_members for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "rsvps read" on event_rsvps for select to authenticated using (true);
create policy "rsvps manage own" on event_rsvps for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Prompts & badges: read all; staff writes prompts; badges written server-side.
create policy "prompts read" on prompts for select to authenticated using (true);
create policy "prompts staff write" on prompts for all to authenticated using (is_staff()) with check (is_staff());
create policy "badges read" on badges for select to authenticated using (true);

-- Reports: file your own, staff reads and handles.
create policy "reports insert own" on reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "reports staff read" on reports for select to authenticated using (is_staff() or reporter_id = auth.uid());
create policy "reports staff update" on reports for update to authenticated using (is_staff());

-- Blocks: yours only.
create policy "blocks manage own" on blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- ── Storage buckets ─────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('post-images', 'post-images', true)
  on conflict (id) do nothing;

create policy "avatar upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "post image upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "public image read" on storage.objects for select using (bucket_id in ('avatars','post-images'));
