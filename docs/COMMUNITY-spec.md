# Grimoire Circle: community spec (v1)

**Status:** settled design, canon for the build. Companion to LUNAR-CYCLE-spec.md.
**Positioning:** a free community for women who want to share, interact and chill together. It does NOT mirror the practice features; it is a social layer with its own surfaces. The practice app stays private and local-first; the Circle is opt-in and account-based.

---

## 1. Surfaces

Four surfaces, one new tab (**Circle**) with three segments plus profiles:

### Feed (collective)
- One collective feed; every post lands here, newest first.
- Post = text + optional photos + optional **Question** tag. Question posts show an answer count and an "answered" state the asker can set.
- Every post also appears on its author's profile (same record, two views).
- Interactions: comments, the **candle** 🕯 (the witnessing reaction; counts shown softly, never ranked), post menu with report / block / mute.
- **Daily prompt** pinned at the top: one question a day; tap to answer pre-fills the composer. Highest-leverage retention feature.
- Composer: fast and image-first (camera-roll grid in the sheet, multi-photo, auto-compress, under three taps to post a photo). Drafts persist.

### Profiles
- Sign in (Supabase auth: email first, Apple/Google later).
- Profile: display/craft name, avatar, short bio, joined date, badges, her posts.
- Welcome ritual on signup: craft name → avatar → one soft question ("what brings you here?") → community agreements → auto "new sister" introduction into the weekly welcome thread.
- First-post nudge with three tap-to-use starters for empty profiles.

### Challenges & Activities
- Admin-created: title, cover, description, start/end dates, Join button, participant strip.
- Members post check-ins as normal posts tagged to the challenge → challenge page has its own mini-feed; posts still appear in the collective feed.
- Progress visible: day counter, participants, completion moment (badge + group "we did it" card).
- Reminders only for joined members, only during the challenge.

### Events
- Cards: date/time, location or link, cover, description.
- RSVP going/interested, attendee faces, add-to-calendar. Upcoming / Past tabs; past events keep photos and chatter.
- 24h and 1h reminders for RSVPs. Live event thread opens 1h before, stays after for photos.

---

## 2. Top-tier layer

- **Notifications as warmth:** "X lit a candle on your post" · "3 women answered your question" · "Challenge starts tomorrow." Batched, quiet hours, per-type toggles.
- **Unread pill** ("12 new posts"), feed restores scroll position.
- **Badges, never ranked:** First Flame (first post) · Circle Keeper (welcomed 10 newcomers) · per-challenge finisher marks. Displayed on profile only.
- **Member spotlight:** weekly pinned card featuring one member (opt-in).
- **Anniversary moments:** "Luna has been with the circle one year 🕯" auto-card.
- **Admin panel (in-app, phone-first):** pin post, feature member, create challenge/event, remove content, review reports. Weekly pulse: new members, posts, most-answered question.

## 3. Safety (non-negotiable, day one)

- Vetted entry: application question / invite code / approval queue. Free ≠ open.
- Anonymity gradient: craft name by default, fully anonymous per post as an option.
- DMs off by default (v1 ships without DMs entirely; later request-based).
- New-member speed bump: accounts under 48h can post but not DM.
- Community agreements screen at signup (no judgment of paths, what's shared stays here, no selling).
- Report → "the keepers have seen this" acknowledgment. Block and mute (member + muted words).
- Keepers: trusted-member role with quiet tools (hide, cool-down).

---

## 4. Data model (Supabase)

```
profiles         id (auth uid), username, display_name, avatar_url, bio,
                 joined_at, role ('member'|'keeper'|'admin'), spotlight_opt_in
posts            id, author_id, text, image_urls[], is_question, answered,
                 challenge_id?, anonymous, created_at, removed_at?
comments         id, post_id, author_id, text, created_at, removed_at?
candles          post_id, user_id, created_at            (pk: post_id+user_id)
challenges       id, title, description, cover_url, starts_at, ends_at, created_by
challenge_members challenge_id, user_id, joined_at, completed_at?
events           id, title, description, cover_url, starts_at, location, link
event_rsvps      event_id, user_id, status ('going'|'interested')
prompts          id, text, show_on (date)
badges           user_id, badge ('first_flame'|'circle_keeper'|'challenge:<id>'), earned_at
reports          id, reporter_id, subject_type, subject_id, reason, status
blocks           blocker_id, blocked_id
mutes            user_id, muted_user_id? , muted_word?
```

RLS: members read everything not removed and not from blocked/muted authors; write own rows; admin/keeper can set removed_at, pins, features.
Storage: `avatars/`, `post-images/` buckets, client-side compression before upload.

---

## 5. Build phases

1. **Mock-data screens (now):** Circle tab (Feed / Challenges / Events), post detail + comments, profile, composer. Zustand store; posting, candles, joins, RSVPs all work locally so the whole flow is feelable.
2. **Supabase foundation:** project + keys from Akeel → auth, schema, RLS, storage; swap store internals from mock to live; welcome ritual + agreements.
3. **Warmth layer:** notifications (expo-notifications + push), daily prompts table, badges, unread pill.
4. **Founder tools:** admin panel, reports queue, spotlight, weekly pulse.

Design language: same tokens as the app (DESIGN-updates.md). Georgia for anything a member wrote; Manrope-style sans for chrome; one gold moment per screen (composer / Join / RSVP); candle not heart; no counts ranked anywhere.
