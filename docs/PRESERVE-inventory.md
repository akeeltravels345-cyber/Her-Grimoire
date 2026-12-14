# Grimoire — what to KEEP, CUT, REWORK

Grounded in the real source (`app/(tabs)/index.tsx`, `rituals.tsx`, `add-ritual.tsx`, `log-ritual.tsx`, `ritual/[id].tsx`, plus `constants/planetaryData`, `services/planetaryHours`, `contexts/AppContext`). Read alongside `FLOW-end-to-end.md` and `HANDOFF-logic.md`.

**Guiding rule:** the redesign changes *hierarchy and framing*, not the engine. Almost every system below is kept — several just move or get reframed away from outcome-pressure. Do not rebuild what already exists.

---

## ✦ KEEP — the crown jewels (do not touch the engine)
1. **Atmosphere & custom celestial art** — the 5-stop purple `LinearGradient`, `StarField` (80 stars + shooting star), colour-wash/vignette overlays, `MoonVisual`, `PlanetVisual`. This IS the brand. Keep as-is.
2. **The astro engine** — `getTodayPlanet` (+ best-workings + day badge + colour), `getCurrentPlanetaryHour` (live, refreshes every 60s), moon-phase calc (`getCurrentMoonPhase`, phase index). This is real, working calculation — the celestial strip (redesign turn 34/35) is just a *smaller surface* onto this exact engine. Keep all of it; the `/planetary` detail page stays as the deep view.
3. **Monthly cadence system** — this already exists and is lovely: day-1 new-month invitation card, days 2–3 intention reminder, days 27+ "this chapter is closing" review banner, `/monthly-intention`, `/month-review`, `monthlySnapshots` with a saved `reflection`. Our turn 36a monthly view is basically this, reframed. KEEP the cadence; align 36a to it (don't build a parallel system).
4. **Manifestations entity** — already present (`manifestations`, status incl. `spilled`, `manifestedCount`). This IS the "intention / working" from the redesign. Elevate it to the spine rather than inventing a new type. (Confirm its full field set + statuses.)
5. **Categories + coreCategories** (colour + icon per category, `resolveCategoryColor`) — the backbone for standing/devotional ritual grouping (protection, ancestral, etc.). Keep; it's how standing rituals get organised.
6. **Rich ritual model + flows** — `scheduledDate`, `status` (completed/dismissed/overdue), `schedule` (`as_needed` / `moon_phase` / `consecutiveDays`), moon-phase scheduling that auto-computes the next phase date, ingredients/tools, per-ritual `journal`, `lastPerformed`. Keep. `add-ritual` (stepped form) and `log-ritual` stay.
7. **Cosmic auto-stamp on logging** — `log-ritual` / quick-log stamp the moon + day-planet + planetary hour at the moment you log. Genuinely magical touch. Keep.
8. **Journaling** — per-ritual journal + `standaloneEntries` + moods + `/write-journal` + `/journal-entry/[id]`, recent-activity feed. Keep (this is Sky).
9. **Interaction craft** — `SwipeableRow` (swipe to dismiss overdue), haptics, the gentle dismissible banners, warm microcopy. Keep.
10. **Overdue / Today grouping** — keep; it becomes Today / Past-due.

---

## ✂ CUT / SOFTEN — the outcome-pressure & moon-as-frame
1. **`completionPct` + escalating `warningLevel`** (`none → soft → amber → red` by day of month) — this is literal guilt escalation toward a completion %. **Remove the %-and-warning framing.** Replace with tending rhythm (days shown up, rituals, signs) — turn 36a. This is the single most important cut given the "don't focus on outcome" goal.
2. **Cosmic cards as top-of-home co-hero** — the Planet card + Moon card grid directly under the header. **Demote** to the configurable celestial strip inside the intention hero (turns 34–35). The data/engine stays; only the prominence drops.
3. **Moon-phase framing of overall practice** ("July's Practice" lunar streak, moon streak badge) — reframe the streak to **rituals/consistency**, not lunar cycles.
4. **`/planetary` as a prominent destination** — keep the page, drop it as a headline tab; reach it from the strip's "→" and from Sky.

Nothing here is deleted wholesale — it's all reframe/demote. The only true removal is the completion-% + warning-level pressure.

---

## ⟳ REWORK — evolve what's there
1. **Manifestations → Intentions (spine).** Same entity, promoted to the Altar hero. Add lifecycle `Planted → Tending → Stirring → {Released | Came to pass}` (Released = honourable, the anti-stall state). Confirm current statuses and map them.
2. **Ritual ↔ Intention link + type.** Add `type: 'working' | 'standing'` and `intentionId`. Working rituals roll into a manifestation; **standing/devotional rituals** (protection, ancestral honouring — use existing categories) recur and count only toward practice tending. This is the user's key requirement and the main *new* model work.
3. **Monthly snapshot → monthly rhythm (36a).** Reuse `monthlySnapshots` + `reflection` + the review cadence; swap the metrics from completion% to days-tended / rituals / signs; keep the "close the month" moment (the day-27 review banner already does this).
4. **Add quarterly + yearly layers (36b/36c)** on top of the existing monthly system — these are genuinely new, but they aggregate data the app already stores (rituals, manifestations, snapshots).
5. **Profile → Self tab** (turn 31): the `/profile` route becomes the 5th tab hub; add standing-ritual management (new surface) + settings groups.

---

## Corrections to earlier docs
- `HANDOFF-logic.md` §2 implied Intention was net-new — it's **the existing `manifestations` entity**, elevated. Don't create a duplicate.
- The monthly review/reflection is **not new** — reuse `/month-review` + `monthlySnapshots`.
- Net-new work is smaller than it looked: ritual `type`+`intentionId`, quarterly/yearly rollups, celestial-strip config, Self tab, global search. Everything else is reframe/move.

---

## Confirm before building
- Full field set + status enum of `manifestations` (to map the lifecycle cleanly).
- Whether rituals can already reference a manifestation today, or that link is net-new.
- Whether `coreCategories` should seed the default standing-ritual categories (protection, ancestral, cleansing).
