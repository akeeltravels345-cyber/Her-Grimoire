-- Support & feature-request tickets.
-- Users file tickets from the in-app Support screen under their own
-- identity (the same anonymous-or-secured auth.uid practice sync uses).
-- RLS: a user can create and read only their own tickets. Replies and
-- status changes are made from the Supabase dashboard (service role),
-- never from the client.

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('support', 'feature')),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 5000),
  email text check (email is null or char_length(email) <= 320),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, created_at desc);

alter table public.support_tickets enable row level security;

drop policy if exists "tickets: insert own" on public.support_tickets;
create policy "tickets: insert own" on public.support_tickets
  for insert with check (auth.uid() = user_id);

drop policy if exists "tickets: read own" on public.support_tickets;
create policy "tickets: read own" on public.support_tickets
  for select using (auth.uid() = user_id);

-- Keep updated_at honest when the dashboard edits a ticket.
create or replace function public.support_tickets_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists support_tickets_touch on public.support_tickets;
create trigger support_tickets_touch
  before update on public.support_tickets
  for each row execute function public.support_tickets_touch();
