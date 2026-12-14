# Grimoire — end-to-end practice logic (first login → full practice)

Companion to `HANDOFF-logic.md`. This walks the whole journey and defines the ritual-type split. Prototype refs: `Altar Home.dc.html`, canvas turns 30–36.

---

## 0. The one idea that shapes everything
Two layers of "tending", never collapsed into an outcome %:
- **Practice tending** — did you show up at all (ALL rituals, both kinds). Powers the day-ribbon, consistency, "showed up N days".
- **Working tending** — attention given to a specific intention (working rituals + signs only). Powers a manifestation's story.

Outcome ("came to pass") is a state the *user* marks, never a number the app computes.

---

## 1. Ritual types  ← the key model change
```
Ritual {
  id
  title
  type            // 'working' | 'standing'          ← NEW
  intentionId     // required if type==='working', null if 'standing'
  cadence         // null (one-off) | {kind:'daily'|'weekly'|'moonPhase'|'sabbat'|'custom', ...}
  category        // free tag: protection | ancestral | cleansing | devotion | ...  (mainly for standing)
  lastCompletedAt
  nextDueAt       // computed from cadence for standing/recurring
}
```
- **Working ritual** — `type:'working'`, has `intentionId`. Completing it → increments that working's tending + may log signs. Rolls into monthly/quarterly/yearly manifestation views.
- **Standing ritual** — `type:'standing'`, `intentionId:null`, almost always has a `cadence`. Protection wards, honoring ancestors, kitchen cleansing, sabbat observances. Completing it → advances `nextDueAt`, counts toward **practice tending** only. Never appears in a manifestation's rollup, never gets a "% there".
- A user can run the app on **standing rituals alone** (devotional practice, no active intention). Intentions are optional, not required.

---

## 2. First launch / onboarding  (all steps skippable, practice-first)
1. **Welcome** — one line on what the app is (a place to hold your practice). No account required to start (local-first; sign in later).
2. **How do you practice? (optional)** — light multi-select of leanings (moon, tarot, herbs, ancestors, energy, "just intention"). Only tailors suggestions; never locks a system. Skippable.
3. **Location & time (optional)** — needed only for the celestial strip / planetary calc. If skipped, the strip defaults off.
4. **Your first intention (optional)** — "What are you calling in?" → seeds Working #1. Skip is a first-class choice ("I'm here for devotion, not a goal").
5. **Set up standing rituals (optional)** — offer starters (Protection ward · Honor ancestors · Cleanse the space) each with a suggested cadence; user adds/edits/skips. This is what lets a no-intention user still have a full practice on day one.
6. **Reminders (optional)** — e.g. dusk. 
7. Land on **Altar**. If nothing was set up, Altar shows gentle first-run prompts ("Plant an intention" / "Add a standing rite") instead of empty cards.

---

## 3. Daily loop (Altar home)
Altar surfaces both layers:
- **Hero** — active intention + celestial strip (from prototype). If no intention: hero becomes a soft "What are you calling in?" prompt, and the day is carried by standing rituals.
- **Today list** = working rituals due **+** standing rituals due, merged, each tagged:
  - working ritual → tagged with its intention ("…for a home that feels like mine")
  - standing ritual → tagged **Devotional / <category>** ("Protection · weekly", "Ancestors · dark moon")
- **Past due** — same merge.
- **Cast (center)** — quick-create/log: pick *log an existing rite* or *cast something new*; if new, choose **working** (attach/create intention) or **standing** (set cadence).
- **Completing a ritual:**
  - working → mark done, +1 working tending, prompt (optional) "notice a sign?"
  - standing → mark done, advance `nextDueAt`, +1 practice tending. No outcome prompt.
- **Log a sign** — attach to a working, or freeform (freeform signs count to practice, not a working).

---

## 4. Rollups over time (turn 36), with both ritual types
- **Monthly (36a) — rhythm.** Day-ribbon = practice tending (ALL rituals). Legend distinguishes *working* vs *devotional* days (and signs). Per-working signs + reflection sit below. Standing rituals show as a small "devotional kept: N of N" line — consistency, not outcome. "Close the month" rite.
- **Quarterly (36b) — season's turning.** Two sections:
  - **Workings** → Carry · Release · Complete (per intention).
  - **Standing practice** → Keep · Pause · Adjust cadence (devotion isn't "released to the universe" — it's a commitment you tend or rest). Default = Keep.
- **Yearly (36c) — almanac.** Metaphor that honors both:
  - **Workings = the stars** (came to pass / still burning / released).
  - **Standing practice = the constellation lines + night itself** — the steady devotional backbone the stars hang in. Surface it as "the practice you kept all year" (e.g. protection kept 48 weeks, ancestors honored each dark moon) rather than as scored stars.

---

## 5. Self / management
- Profile + practice snapshot: **days tended**, rituals (working + standing), signs, workings held. Streak = consistency of showing up, not lunar.
- **Manage standing rituals** — list with cadences, pause/resume, edit. (New surface; the old app had no home for recurring devotional rites.)
- Settings groups Practice / Account as in turn 31.

---

## 6. State machines
**Intention (Working):** `Planted → Tending → Stirring(signs) → { Released | Came to pass }`. Released and Came-to-pass are both honorable terminal states. Complete/Release chosen at quarterly review or anytime.

**Standing ritual:** `Active → (Paused) → Active`, with `nextDueAt` cycling on completion. Terminal only if user retires it. Never has an outcome state.

---

## 7. Open decisions for you
1. Onboarding depth — the 7 steps above, or a shorter 3-step (welcome → intention *or* standing → done)?
2. Yearly treatment of standing practice — "backbone/lines" metaphor, or a small separate "devotion kept" section?
3. Should freeform signs (not tied to a working) exist, or must every sign attach to an intention?
4. Can a working ritual also be recurring (e.g. "light the candle nightly until it comes to pass"), or are working rituals always one-off casts? (Model allows both; confirm product intent.)
5. Do sabbats/Wheel-of-the-Year come pre-loaded as standing rituals, or user-added only?
