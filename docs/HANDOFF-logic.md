# Grimoire redesign — engineering handoff (logic & functionality)

**Scope:** behaviour, data and rules. Visuals are carried by the prototype, not this doc.
**Prototype:** `Grimoire Dashboard.dc.html` → turn **40** is the canon board (every confirmed screen, in order of use). Turn 38 = onboarding, 36 = tracking horizons, 33–35 = Altar + celestial strip.
**Companions:** `PRESERVE-inventory.md` (what to keep/cut/rework in the existing source) · `FLOW-end-to-end.md` (screen-by-screen journey).

**Guiding rule:** the redesign changes *hierarchy and framing*, not the engine. The gradient/starfield atmosphere, the astro engine, the cosmic auto-stamp, moon-phase scheduling and the monthly cadence system all stay. Do not rebuild them.

---

## 0. Core reframe

The app no longer organises around the moon. The spine is **intention / manifestation** — "what you're working toward" — path-agnostic. The moon remains, demoted to a supporting signal in the Altar hero's celestial strip.

Second reframe, equally important: **success is tending, not outcome.** Every surface that previously computed `completionPct` or escalated a `warningLevel` is replaced by *days tended · rituals · signs noticed*. There is no progress bar and no guilt escalation anywhere in the new model.

Rituals split into two kinds:
- **Working** — serves an intention, rolls up into it.
- **Standing / devotional** — protection, ancestors, cleansing. Recurring, holds the practice, **never** counted toward an outcome.

---

## 1. Navigation

**Was:** Altar · Cauldron · Cast · Sky · Cosmos.
**Now:** Altar · Cauldron · **Cast (raised centre)** · Sky · **Self**.

- `Cosmos` is removed **as a destination**. Its planetary/lunar reference content (`/planetary`) still exists and is reached from the celestial strip's `→` and from Sky.
- `Self` is new: profile + practice + settings + account (§11).
- **Search** is not a tab. Global header icon → modal sheet (§12).
- `Cast` opens a **quick-action sheet**, not a screen (design: turn 42a): *Log a rite* → log screen · *Cast something new* → add-ritual form · *Notice a sign* → sign sheet. The sheet also lists tonight's due rites for one-tap logging (each writes a log with the cosmic stamp, no intermediate screen). Dismissing returns to the tab underneath.

---

## 2. Data model

```
Intention {                        // = the EXISTING `manifestations` entity, elevated.
  id                               //   Do NOT create a duplicate entity.
  title                            // "A home that feels like mine"
  createdAt                        // drives "tended for N weeks"
  status                           // planted | tending | stirring | released | cameToPass | spilled
  ritualCount                      // completed working-rituals toward it  ← replaces lunar streak
  signCount                        // signs noticed while it was open
  reflection                       // optional note, monthly/quarterly
  seasonDecision                   // carry | release | complete  (set at quarterly review)
}

Ritual {
  ...existing fields               // scheduledDate, status, schedule, category, steps, tools…
  type          // NEW: 'working' | 'standing'
  intentionId   // NEW: nullable. Required when type === 'working'
}

Sign {                             // "noticing" — lightweight journal entry
  id, intentionId?, noticedAt, text, kind, cosmicStamp
}
```

**Lifecycle:** `Planted → Tending → Stirring → { Released | Came to pass }`.
`Released` is honourable and must read that way in copy — it is the anti-shame state, not a failure.

**Metric migration:** the lunar-cycle streak is removed. Consistency = **rituals completed** (per intention and aggregate) + **days tended**.

---

## 3. Onboarding (turn 38)

Six core steps, then a fork. **Every step is skippable** and produces a usable altar regardless.

| # | Step | Writes | Notes |
|---|------|--------|-------|
| 1 | Name | `user.name` | Free text; also used in copy throughout |
| 2 | Path & experience | `user.path`, `user.level` | Existing app step, kept. Path is *flavour only* — never gates features |
| 3 | Pillars | `user.pillars[]` | 2–4 chosen from the existing `coreCategories`; seeds category colours |
| 4 | Allies | `user.allies[]` | Optional; deities/ancestors/guides. Feeds standing-rite suggestions |
| 5 | Sky | `user.location`, birth data (optional) | Only step that needs a permission. Location → planetary hours + ascendant. Skipping falls back to device timezone with no ascendant |
| 6 | Standing rites | seeds 1–3 `Ritual{type:'standing'}` | Pre-filled from pillars + allies. Recurring, no intention link |

**Ready fork:** "Set your first intention now, or later?"
- *Now* → enters the intention walk-through (its own space, not a step; it is the most consequential decision in the app so it gets room).
- *Later* → Altar opens in an **empty-intention state**: standing rites are already there, hero shows a single invitation to name what you're calling in.

Rules: no step blocks Save; onboarding completion is idempotent (re-runnable from Self); nothing written here is required by any later screen.

---

## 4. Altar (home) — turn 33b + 34a/35

- **Hero = the active intention.** Title, emblem orb, stat strip `rituals · weeks tended · signs`. Live-increments when a ritual is completed in session.
- **Celestial strip** at the hero's base (§5).
- **Ritual list** keeps the existing **Today / Past-due** grouping, `SwipeableRow` dismiss, haptics. Working rituals show the intention they serve on the sub-line; standing rituals show their category instead.
- **This-month card** keeps "View breakdown →" → monthly rhythm (§9). Badge reads `✦ 12 rituals`, never a moon streak or a %.
- **Recent** card unchanged; entries attribute to an intention when they have one.
- **Monthly cadence banners are kept as built** (day-1 new-month invitation, day 2–3 intention reminder, day 27+ "this chapter is closing"). Only the copy changes: no completion %, no warning escalation.

---

## 5. Celestial strip — configurable (turns 34–35)

Up to **4 cells**, drawn from a fixed option set, in user order:
`dayRuler` · `planetaryHour` (live, refreshes 60s) · `moonPhase` · `ascendant`.

- **Default ON:** dayRuler, planetaryHour, moonPhase. **Default OFF:** ascendant.
- `→` opens the config sheet: live preview at top, one toggle row per option showing its computed value, drag handles for order, "Showing · N of 4".
- Hard cap 4 for legibility; keep the cap if more readings are added.
- Persist selection + order in user settings.
- Values come from the **existing** astro engine (`getTodayPlanet`, `getCurrentPlanetaryHour`, `getCurrentMoonPhase`). No new astronomy.

```
cfg   = { dayRuler:true, planetaryHour:true, moonPhase:true, ascendant:false }
strip = order.filter(k => cfg[k]).slice(0, 4)
```

---

## 6. Add ritual — three steps (canon board, screen 4)

The existing 12+ field form, staged. **Only step 1 is required**; Save is live from step 1 onward.

**Step 1 · Essence** — `name` (required) · `type` working/standing (required, new field) · `intentionId` (shown only when `type === 'working'`; defaults to the active intention) · `schedule` ∈ `daily | weekly | monthly | moon_phase | one_time` (maps to existing `as_needed` / `moon_phase` / `consecutiveDays`) · `category` from `coreCategories`.

**Step 2 · The work** — `purpose` text · `tools[]` chips (add/remove) · `steps[]` ordered, reorderable, add/delete · `duration` ∈ `5m | 20m | 1h | open`.

**Step 3 · Timing & signs** —
- **Sky suggestion** from the astro engine: next weekday whose ruler matches the category's affinity + that planet's next hour. `Use it` writes `scheduledDate`; `Pick my own` opens the date picker.
- **Moon phase** picker — selecting a phase **auto-computes `scheduledDate`** from the next occurrence (existing behaviour, preserved). `None` clears it.
- **Correspondences** — colour / crystal / herb, pre-filled from `constants/planetaryData` by category; editable.
- **Reminders** — `remindAt` (toggle + time, default dusk) · `consecutiveDays` ("repeat for N nights running") · `isPrivate` toggle.

Validation: name non-empty; `type:'working'` requires an `intentionId`; `schedule:'moon_phase'` requires a phase. Everything else optional.

---

## 7. Log ritual + cosmic stamp

Unchanged engine, kept deliberately — this is a crown jewel.
- On log, **auto-stamp** moon phase + day ruler + current planetary hour at that moment; store on the log record; render as the cosmic-context card.
- Mood multi-select, optional note, optional photo.
- Completing a working ritual increments `intention.ritualCount` and the Altar hero count. Completing a **standing** ritual increments *days tended* only — it never touches an intention.
- Quick-log from the list uses the same stamp.

---

## 8. Cauldron

Segments: **Practice** (week strip + today's rites) · **Library** (spellbook) · **Workings** (intentions).
Row states, all four visible in the canon board: `Due` · `Sched` · `Overdue` · `Done` (struck through, dimmed). Overdue rows keep swipe-to-dismiss.

---

## 9. Tracking — three horizons, no percentages (turn 36)

**Monthly (36a) — rhythm.** Reuses the existing `monthlySnapshots` + `reflection` + `/month-review` cadence. Metrics swap to: ribbon of **days tended** (empty days are neutral, never red), **rituals** count, **signs** count, the signs themselves, and one reflection prompt. "Close the chapter" flow stays.

**Quarterly (36b) — the season's turning.** Every ~90 days (or on the next Wheel-of-the-Year sabbat) each open intention asks for exactly one decision: **Carry** · **Release** · **Complete** → writes `seasonDecision` and moves `status`. Nothing auto-expires; silence carries by default.

**Yearly (36c) — the almanac.** The year as a constellation: a guiding word, one star per working sized by tending and brightened by outcome. Aggregates data the app already stores; no new capture.

---

## 10. Sky & noticing a sign

Sky is the journal: per-ritual entries + `standaloneEntries` + moods + `/write-journal`. A **sign** is the fast path — a couple of taps, optionally attached to an intention, cosmic-stamped like a log. Signs feed the monthly count and the intention's `signCount`.

*(Screens for Sky journal + note-a-sign are the remaining unbuilt pair — see backlog.)*

---

## 11. Self (new tab)

One scroll: profile → practice snapshot → settings.
- Header: avatar + global search icon.
- Snapshot: hero = **moons of practice / consistency** (rituals-based, not lunar cycles) + Rites cast · Signs read · Manifested.
- **Practice group:** Moon & location · Ritual reminders · Appearance · Home & lock widgets · **Standing rites** (manage — new surface) · Lock the journal (biometric).
- **Account group:** Email & sign-in · Privacy & data · Membership (Grimoire+) · Help & feedback · Sign out.
- Re-run onboarding lives here.

---

## 12. Global search

Header icon on any screen → modal sheet. One field, recent seeks, unified results across **rites · signs · moons/reference**. No per-type tabs. Dismiss returns you exactly where you were; it never navigates the tab.

---

## 13. Build checklist

**Data**
- [ ] Elevate `manifestations` → Intention; add lifecycle statuses, `signCount`, `seasonDecision`.
- [ ] `Ritual.type` + `Ritual.intentionId`; backfill existing rituals as `working` under a default intention, or `standing` where category ∈ protection/ancestral/cleansing.
- [ ] `Sign` records + cosmic stamp reuse.

**Remove / reframe**
- [ ] Delete `completionPct` and `warningLevel` escalation everywhere.
- [ ] Replace lunar-streak metric with rituals-completed + days-tended.
- [ ] Remove `Cosmos` tab route (keep `/planetary` as a reachable page).

**Add**
- [ ] `Self` tab route + screen.
- [ ] Global search sheet + header trigger.
- [ ] Celestial-strip config (state, persistence, sheet).
- [ ] Add-ritual 3-step staging + `type` field + validation rules.
- [ ] Quarterly + yearly rollups over existing stored data.
- [ ] Onboarding steps 3–6 + the ready fork + decoupled intention walk-through.

**Keep untouched**
- [ ] Gradient/starfield/moon-planet art, Today/Past-due logic, `SwipeableRow`, haptics, cosmic auto-stamp, moon-phase auto-scheduling, monthly cadence banners, `coreCategories` + colour resolution, journaling.

---

## 14. Open / backlog

- Sky journal + note-a-sign screens (last unbuilt pair).
- Multi-working "garden" Altar (32b) as an alternative to single active intention.
- Additional strip readings (sign, element) — keep the ≤4 cap.
- Strip reorder persistence.
- "Tend this working" intention-detail screen (hero `→` target).

**Confirm from source before building:** full field set + status enum of `manifestations`; whether rituals can already reference a manifestation today; whether `coreCategories` should seed the default standing-rite categories.
