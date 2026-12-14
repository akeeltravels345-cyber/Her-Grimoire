# Handoff: Grimoire — intention-led redesign

**Read this file first.** It is the entry point for a fresh Claude session with no memory of the design conversation.

---

## Overview

Grimoire is an existing React Native / Expo witchcraft practice app (`app/(tabs)/index.tsx`, `rituals.tsx`, `add-ritual.tsx`, `log-ritual.tsx`, `ritual/[id].tsx`, `contexts/AppContext`, `constants/planetaryData`, `services/planetaryHours`). This bundle is a **redesign** of its information architecture and screens.

The redesign does two things:

1. **Changes the spine from the moon to intention.** What the user is working toward becomes the hero of home; the moon is demoted to a configurable hairline strip inside that hero.
2. **Replaces outcome-pressure with tending.** Every `completionPct`, progress ring and escalating `warningLevel` is removed and replaced by *days tended · rituals · signs noticed*. Nothing in the new model can make a user feel behind.

It also splits rituals into **working** (serves an intention) and **standing / devotional** (protection, ancestors, cleansing — recurring, never scored).

**The engine is not being rebuilt.** The gradient/starfield atmosphere, the astro engine (day ruler, live planetary hours, moon phase), the cosmic auto-stamp on logging, moon-phase auto-scheduling, `coreCategories`, `SwipeableRow`, haptics and the monthly cadence system all stay as they are. `PRESERVE-inventory.md` is the authority on what to keep, cut and rework — read it before changing any existing file.

---

## About the design files

`Grimoire Dashboard.dc.html` is a **design reference created in HTML** — a prototype of intended look and behaviour, not production code to copy. Recreate it in the app's existing React Native environment using its established components, navigation and styling patterns. Do not port the HTML, the inline styles, or the SVG markup verbatim; translate them (e.g. `react-native-svg` for glyphs, `expo-linear-gradient` for the gradient, which the app already uses).

`Altar Home.dc.html` is a standalone, more fully realised version of the Altar screen — use it as the fidelity reference for that one screen.

## Fidelity

**High fidelity.** Colours, type, spacing, radii and copy are final. `DESIGN-updates.md` lists the exact tokens. Match them.

---

## Where everything is

| File | What it holds |
|---|---|
| `HANDOFF-logic.md` | **The spec.** Behaviour, data model, per-screen rules, validation, build checklist. Start here after this README. |
| `DESIGN-updates.md` | Visual side: exact tokens (gradients, ink roles, accents, type, geometry), per-screen visual changes, the six system rules. |
| `FLOW-end-to-end.md` | The journey screen-by-screen, in five acts, plus open product questions. |
| `PRESERVE-inventory.md` | KEEP / CUT / REWORK against the real source files. Read before touching existing code. |
| `Grimoire Dashboard.dc.html` | The exploration canvas. **Turn 40 is the canon board** — every confirmed screen in order of use. Later turns (41–43) are icon and sheet decisions. Earlier turns are history; ignore unless referenced. |
| `Altar Home.dc.html` | Standalone Altar screen at full fidelity. |

Open the canvas in a browser and read turn 40 top-down; it is the shortest path to understanding the product.

---

## What is designed and confirmed

**Act I — onboarding (turn 38):** six skippable steps (Name · Path & experience · Pillars · Allies · Sky · Standing rites) → a Ready fork asking "set your first intention now, or later?" The intention walk-through is deliberately decoupled from onboarding.

**Act II — the daily loop (turn 40):**
1. **Altar** (33b + celestial strip 34a, config sheet 35a) — intention hero, Today/Past-due list, this-month card, recent.
2. **Ritual detail** — text-forward, one primary "Log this rite".
3. **Log ritual** — cosmic auto-stamp card, moods, note, photo.
4. **Add ritual** — the full form in **three steps**: Essence · The work · Timing & signs. Only step 1 is required.
5. **Cauldron** — Practice / Library / Workings; row states Due · Sched · Overdue · Done.
6. **Self** (31a) — profile, practice snapshot, Practice + Account settings groups.

**The Cast button (turns 41–43):** the raised centre tab is a **large hollow pentagram** (34px in a 56px gold orb, stroke 1.35) with two gold hairline rings pulsing outward on a 2.8s loop, offset 1.4s. A fingerprint was considered and **rejected** — it means *authenticate* on every phone and collides with the app's own Lock-the-journal biometric setting.

**What Cast opens (turn 42a):** not a screen — a half-height sheet over a dimmed, blurred Altar. Three rows in priority order (*Log a rite* — gold · *Cast something new* · *Notice a sign*), then **Due tonight** with tap-to-log circles so the commonest action costs one tap.

**Act III — tracking (turn 36):** monthly rhythm (36a, days-tended ribbon — empty days neutral, never red), quarterly turning (36b, one decision per working: Carry / Release / Complete), yearly almanac (36c, a constellation, not a report card).

**Navigation:** Altar · Cauldron · **Cast** · Sky · Self. The `Cosmos` tab is removed as a destination; `/planetary` survives as a page reached from the strip's `→` and from Sky. Search is a global header icon opening a modal sheet, not a tab.

---

## Not yet designed — do not invent these

1. **Sky journal + "notice a sign"** — the two remaining daily-loop screens. The sign sheet is referenced by the Cast sheet, so it will be needed early. Ask before designing it.
2. **"Tend this working"** intention-detail screen — the target of the hero's `→`.
3. Real imagery. Every screen is gradient and type only, by choice.

---

## Suggested build order

1. Data first: elevate `manifestations` → Intention (lifecycle statuses, `signCount`, `seasonDecision`); add `Ritual.type` + `Ritual.intentionId`; backfill.
2. Strip `completionPct` / `warningLevel` everywhere; swap the streak metric to rituals + days tended.
3. Altar rebuild (hero + list) — the screen everything else hangs off.
4. Celestial strip + config sheet.
5. Nav change: remove Cosmos, add Self, add the Cast sheet.
6. Add-ritual three-step staging + `type` field + validation.
7. Monthly rhythm rewrite, then quarterly and yearly rollups.
8. Global search sheet.

Full checklist, including a **keep untouched** list, is at the end of `HANDOFF-logic.md`.

---

## Open questions for the product owner

Carried from `PRESERVE-inventory.md` and `FLOW-end-to-end.md` — answer before step 1:

- Full field set + status enum of the existing `manifestations` entity.
- Can rituals already reference a manifestation, or is that link net-new?
- Should `coreCategories` seed the default standing-rite categories?
- Can a working ritual be recurring, or are workings always one-off casts?
- Must every sign attach to an intention, or can signs be freeform?
- Do sabbats come pre-loaded as standing rituals?
