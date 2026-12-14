-- Grimoire Circle — hardening + first-content seed.
-- Run AFTER schema.sql, in the Supabase SQL editor.

-- ── Hardening ───────────────────────────────────────────────────────────────
-- 1) The very first profile created becomes admin (that's you).
-- 2) Nobody can change their own role afterwards; only staff can.
create or replace function guard_profile_role()
returns trigger language plpgsql security definer as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from profiles) = 0 then
      new.role := 'admin';        -- founder's account
    else
      new.role := 'member';       -- everyone else starts as member
    end if;
    return new;
  end if;

  if new.role is distinct from old.role and not is_staff() then
    new.role := old.role;         -- silently refuse self-promotion
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_role_guard on profiles;
create trigger profiles_role_guard
  before insert or update on profiles
  for each row execute function guard_profile_role();

-- ── Daily prompts for the first two weeks ───────────────────────────────────
insert into prompts (text, show_on) values
  ('What is one small thing you did for yourself today, magical or not?', current_date),
  ('What are you calling into your life this season?', current_date + 1),
  ('Share a sign or synchronicity you noticed recently.', current_date + 2),
  ('What does your practice look like on an ordinary Tuesday?', current_date + 3),
  ('Which woman, living or passed, inspires your craft?', current_date + 4),
  ('What are you ready to release?', current_date + 5),
  ('Show or describe your altar, however humble.', current_date + 6),
  ('What scent instantly shifts your energy?', current_date + 7),
  ('What is a ritual you invented yourself?', current_date + 8),
  ('What did you dream last night?', current_date + 9),
  ('Which card, herb, or crystal keeps finding you lately?', current_date + 10),
  ('What would you tell a sister just starting her path?', current_date + 11),
  ('Where do you feel most magical?', current_date + 12),
  ('What is quietly going right in your life at the moment?', current_date + 13)
on conflict (show_on) do nothing;

-- ── First challenges ─────────────────────────────────────────────────────────
insert into challenges (title, description, emoji, starts_at, ends_at) values
  ('New moon vision boards', 'Build a vision board for the coming cycle. Post a photo of it (or a corner of it) before the new moon. No perfection allowed, only longing.', '🌑', now(), now() + interval '14 days'),
  ('7 nights of candle work', 'One candle, one intention, seven nights running. Post a check-in each night you keep the flame. Miss a night? Start where you are, not over.', '🕯', now() + interval '2 days', now() + interval '9 days'),
  ('A sign a day', 'For one week, post one sign, omen or synchronicity you noticed that day. Watch how fast the world gets loud when the circle listens together.', '👁', now() + interval '7 days', now() + interval '14 days');

-- ── First events ─────────────────────────────────────────────────────────────
insert into events (title, description, emoji, starts_at, location) values
  ('Full moon circle', 'Live full-moon gathering: intention sharing, a guided release, and unstructured chill after. Cameras optional, tea mandatory.', '🌕', now() + interval '28 days', 'Video circle (link on the day)'),
  ('Welcome gathering', 'A soft first meeting: introductions, what brought us here, and what this circle wants to become. Come as you are.', '🫖', now() + interval '7 days', 'Video circle');
