# Grimoire redesign — design updates

Companion to `HANDOFF-logic.md` (behaviour) — this doc is the **visual + UX side**. Reference: `Grimoire Dashboard.dc.html`, turn **40** (canon board: every confirmed screen, in order of use).

---

## 1. What changed, in one paragraph

The atmosphere is untouched — same five-stop purple gradient, starfield, glass cards, Georgia display serif. What changed is **what the eye lands on first**. The cosmic hero is gone from the top of home; the active intention takes that slot and the sky folds into a hairline strip beneath it. Gold is introduced as the "now / do this" accent so the lavender palette stops having to carry both mood and emphasis. Every percentage, ring and warning colour is removed.

---

## 2. Tokens (as built in the prototype)

**Surfaces**
- Primary gradient: `linear-gradient(160deg, #4A2875 0%, #3A1F65 22%, #2D1855 48%, #231245 72%, #1C0E3A 100%)`
- Self / hub variant: `radial-gradient(130% 90% at 50% 8%, #2d1b57 0%, #1c1142 46%, #140b28 100%)`
- Glass card: `rgba(255,255,255,.045–.06)` + `1px solid rgba(255,255,255,.08–.12)`
- Gold card: `linear-gradient(150deg, rgba(232,200,138,.14), rgba(155,109,181,.08))` + `1px solid rgba(232,200,138,.2)`
- Nav pill: `rgba(24,16,44,.72)` + `blur(18px)`, gold hairline, `radius 26px`

**Ink**
| Role | Value |
|---|---|
| Display / primary | `#F5D5E0` |
| Lavender bright / accent text | `#DFC4EB` |
| Lavender body | `#C4B0D8` |
| Muted label | `#8878A8` |
| Disabled | `#4f4668` – `#6f6688` |

**Accents** — gold `#E8C88A` (now / active / primary action, pale `#F5E6C4`) · lavender `#C9A0DC` (links, secondary) · love `#EC8FBE` · prosperity `#7ED4A8` · protection `#7FB0FF` · overdue `#E88898` · signs `#7EC4E8`

**Type** — display: Georgia serif, 17–40px, regular weight, italic for warmth ("a witch since the Wolf Moon"). UI: Manrope 500/600/700, 13–14px body. Eyebrow labels: Manrope 600 / 10px / `.16em` tracking / uppercase / `#8878A8`.

**Geometry** — radius: field & chip 12–15px, card 16–18px, pill 20–26px. Card padding 13–18px. Section rhythm: `margin-top:18px` between labelled groups, 10–11px label→content.

---

## 3. Screen-by-screen updates

**Onboarding (turn 38)** — type-led, one question per screen, no illustrations. Skip is always visible and never styled as a warning. The ready fork is deliberately quiet: two lines of Georgia, no hero art, so the intention walk-through that follows feels like the real beginning.

**Altar (33b + 34a/35)** — hero glass card now holds the intention: emblem orb, title in Georgia, three-stat strip (`rituals · weeks · signs`). The moon is a **hairline celestial strip** in the hero's tinted footer — three cells, glyph-led, divided by hairlines, `→` at the end. Config sheet rises over a dimmed dashboard with a live preview of the strip at the top.

**Ritual detail** — text-forward. Name + intention as the lead, one primary "Log this rite", a three-chip facts strip; everything else folds below.

**Log ritual** — the cosmic-context card is the visual reward: auto-stamped moon, day ruler and planetary hour, rendered as a gold-tinted card. Moods are chips, not a scale.

**Add ritual (screen 4, now 3 steps)** — three-segment pip bar under the header; gold pip = current. Step 1 essence, step 2 the work, step 3 timing & signs. The working/standing choice is a two-card selector (`✦` lavender / `◈` gold) — the only place in the app where two cards compete for a tap, because it's the field that changes everything downstream. Step 3's sky suggestion is a gold card so the astro engine reads as a gift, not a form field.

**Cast sheet (42a)** — half-height sheet over a dimmed, blurred Altar. Three rows in priority order, the first one gold (log a rite); below them, tonight's due rites with tap-to-log circles so the commonest action is one tap.

**Cauldron** — segment control (Practice · Library · Workings), week strip with today filled in lavender gradient and the scheduled day gold-outlined. Rows carry a 4px category spine on the left and a status pill on the right: `Due` gold · `Sched` green · `Overdue` blush · `Done` struck-through and dimmed at 2.8% white.

**Tracking (36a/b/c)** — monthly is a ribbon of days tended; empty days are neutral grey, never red. Quarterly is one decision per working (Carry green · Release lavender · Complete gold). Yearly is a constellation, no chart axes.

**Self (31a)** — the one screen on the radial gradient. Avatar → name → one italic line of practice → gold "moons of practice" card → three-count → settings in two grouped lists with hairline dividers.

---

## 4. Rules the system holds

- **One gold moment per screen.** Gold marks the single thing that is *now*; if two elements are gold, one is wrong.
- **Georgia for meaning, Manrope for mechanics.** Anything the user wrote or the sky said is serif; anything the app labels is sans.
- **No progress rings, no percentages, no red.** Absence is rendered as neutral, never as a warning.
- **The Cast button is a large hollow pentagram** — drawn at ~34px inside the 56px gold orb, stroke 1.35, so it fills the disc rather than sitting timidly in the middle. It is the only glyph in the app allowed to touch its container's edge. Two gold hairline rings pulse out of the disc on a 2.8s loop (offset 1.4s) — the touch affordance comes from motion, never from a borrowed biometric glyph. A fingerprint was explicitly rejected: it means *authenticate* on every phone and collides with the Lock-the-journal setting.
- **Emoji only for moon phases** (🌑🌒🌕🌘) — they're glyphs there, not decoration. Everything else is an inline SVG or a typographic mark (`✦ ◈ ✧ ❧`).
- **Cards don't nest more than twice.** If a third level is needed, it becomes a sheet.
- **Empty states are invitations,** written in Georgia italic, and always offer exactly one action.

---

## 5. Still to design

- Sky journal + note-a-sign (the last unbuilt pair).
- "Tend this working" intention detail — the hero `→` target.
- Real imagery: every screen currently uses gradient and type only. If you want photography or illustrated correspondences (herbs, crystals), send assets and I'll place them.
