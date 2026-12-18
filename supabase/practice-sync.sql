-- Practice data tied to the user's profile (anonymous or secured).
-- Offline-first: the app's AsyncStorage/localStorage stays the working copy;
-- this table is the durable per-user mirror. One row per storage key.
-- Run in the Supabase SQL editor (project ytflldwrljslndfkzegd).

create table if not exists public.practice_data (
  user_id    uuid        not null default auth.uid(),
  key        text        not null,
  value      text,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.practice_data enable row level security;

drop policy if exists "own practice read"   on public.practice_data;
drop policy if exists "own practice insert" on public.practice_data;
drop policy if exists "own practice update" on public.practice_data;
drop policy if exists "own practice delete" on public.practice_data;

create policy "own practice read"   on public.practice_data for select using (auth.uid() = user_id);
create policy "own practice insert" on public.practice_data for insert with check (auth.uid() = user_id);
create policy "own practice update" on public.practice_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own practice delete" on public.practice_data for delete using (auth.uid() = user_id);
