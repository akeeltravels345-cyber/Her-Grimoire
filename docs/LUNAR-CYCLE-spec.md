# Grimoire: lunar cycle engine spec

**Status:** settled design, canon for the build. Amends the redesign handoff doc.
**Settled:** 2026-07-30, in conversation with Akeel.

The three loops this system makes rock solid:

1. Deciding what to remove, change, or invite into your life, then deciding what rituals to perform this cycle to get there.
2. Scheduling and tracking cycle, weekly, and daily rituals.
3. Tracking outcomes: what rituals work, what don't, how long things take to show up, logging signs along the way, seeing history, then recalibrating for the next cycle.

**Core rule:** the calendar stays visible everywhere (dates render as normal dates), but the engine runs on the cycle of the moon. Chapters, reviews, plans, and streaks are keyed to lunations, never to calendar months.

---

## 1. The model

```
Cycle (one lunation, keyed by its new-moon date)
  └─ Intention = the ESSENCE            "abundance" · "peace in my home" · "release fear"
       qualitative, directional          asked fresh each New Moon: carry it, or set a new one
       never "comes to pass"             it colors the cycle; it is not a deliverable
       one essence at a time             the Altar hero IS the current essence
       │
       └─ Working rituals                each carries its own TANGIBLE ASK
            tangibleOutcome (existing)   "the promotion lands" · "£2k in freelance work"
            outcome tracked per ask      this is what can stir, show signs, come to pass

  └─ Standing rituals                    no essence link, no ask; protection, ancestors,
                                         cleansing; recurring; they tend the practice
```

Key consequences:

- **The intention/essence is per-cycle.** At each New Moon: "carry this essence, or set a new one?" Carrying is frictionless and unlimited; no pressure to novelty.
- **The tangible asks live on rituals.** The existing `tangibleOutcome` field stays. The existing per-ritual manifestation record (brewing/stirring/spilled) becomes the tangible-ask tracker, re-parented under the cycle essence. Do not invert the data model; add one hop up.
- **Asks outlive cycles.** An ask made under March's essence may land in June. Open asks persist until they come to pass or are released.
- **Efficacy is automatic.** Ritual and ask are the same unit. A ritual's track record = its asks that landed. Time-to-manifest = ask created → came to pass, displayed in moons ("came to pass 2 moons later"). No credit quiz needed.
- **Signs attach to asks**, with a free-floating option that belongs only to the cycle when no ask clearly fits.
- **Polarity** on the essence and on working rituals: invite / change / release. Drives default scheduling (invite → waxing half, release → waning half).

---

## 2. The cycle, beat by beat

| When | Moment | What the app does |
|---|---|---|
| 🌑 Day 0, New Moon | **Planting** (ceremony) | "Carry this essence, or set a new one?" Then choose and schedule the cycle's rituals; each working ritual states its tangible ask. Invite work defaults into waxing dates, release work into waning dates, with sky suggestions (planet day/hour) inside the window. Writes the Cycle Plan. |
| 🌒 Days 1-14, waxing | Daily loop | Do the rites, log with cosmic stamp, note signs. No ceremony. |
| 🌕 ~Day 15, Full Moon | **Harvest** (ceremony) | Per open tangible ask: "nothing yet / stirring / came to pass?" Celebration fires on came-to-pass. Signs reviewed while fresh. |
| 🌘 Days 16-27, waning | Daily loop | Release and banishing rites run here. Signs still logged. |
| 🌚 ~Day 28, dark moon | **Recalibration** (ceremony) | Review the cycle: rituals planned vs done, signs, ask movement. Adjust. Flows directly into the next Planting in the same sitting. |

### Resilience rules

- **Missed-harvest grace:** skipping the Full Moon ceremony is silent; its questions fold into the Recalibration. No nag, no shame state, nothing "behind".
- **Mid-cycle joiners plant immediately** into a partial first cycle. Nobody waits for the moon.
- **Silence carries by default:** essences and open asks roll forward untouched if the user does nothing.

### Review layers (who asks the big question)

- **Recalibration (every cycle):** operational only. Adjust plans, pick next rituals. Complete/release always available, never demanded.
- **Season's turning (solstices + equinoxes, 4x a year):** the one deliberate gate. Each *lingering open ask* must answer: carry / release / complete. Attaches to the first Recalibration on or after the solstice/equinox; never a fifth ceremony. `Released` is honourable in all copy: the anti-shame state, not failure.
- **Yearly almanac:** the year as a constellation; one star per working, sized by tending, brightened by outcome. Pure aggregation, no new capture.

---

## 3. Loop details

### Loop 1: intending (Planting)

1. Essence: carry or set new, with polarity (invite / change / release).
2. Choose the workings: pick from Library or create via the 3-step add flow; each working ritual states its tangible ask.
3. Output: the Cycle Plan, a dated set of rituals for this lunation. This is the contract reviewed at Harvest and Recalibration.

The existing `/monthly-intention` flow becomes this ceremony.

### Loop 2: doing (daily/weekly)

Existing engine, re-clocked:

- Schedules daily / weekly / moon-phase / one-time all exist; `monthly` becomes **`per_cycle`** (fires once per lunation, placed at plan time).
- Altar keeps Today / Past-due grouping, SwipeableRow, haptics. Working rituals sub-line the essence they serve; standing rituals show category.
- Cycle position replaces day-of-month: "Waxing gibbous · 4 nights to Full."
- Log with cosmic auto-stamp (moon + day ruler + planetary hour) unchanged: crown jewel, do not touch.
- Completing a working ritual live-increments the hero stats. Completing a standing ritual counts toward days tended only.
- Cycle notifications: Full Moon eve ("harvest tomorrow"), dark-moon eve ("new cycle plants tomorrow").

### Loop 3: learning (Harvest + Recalibration + history)

- **Harvest:** per-ask movement check, celebration on came-to-pass (existing `CelebrationModal`).
- **Recalibration:** cycle report (planned vs done, signs, movement), adjustments, flows into Planting.
- **History views** (all derivable from stored data):
  - *Ask timeline:* asked → each cycle's rituals and signs → outcome, time shown in moons.
  - *Ritual efficacy:* per library ritual: times performed, asks served, asks landed.
  - *Cycle shelf:* past lunations as closed chapters. Streak = **consecutive moons closed** (the "moons of practice" stat in the Self tab).

### Tending semantics

- Per essence/ask "tended": wall time since planted (weeks/moons).
- Aggregate "days tended": days with at least one completed ritual of any kind.

---

## 4. Data changes

| Area | Change |
|---|---|
| `monthlySnapshots` keyed `"YYYY-MM"` | becomes `Cycle` keyed by new-moon date (a calendar month can hold two full moons; month keys break) |
| New: `Cycle` | `{ id: newMoonISO, newMoonAt, fullMoonAt, nextNewMoonAt, essenceId, plan: {ritualIds[]}, reflection?, closedAt? }` |
| Essence (elevated from `manifestations` naming, but see note) | `{ id, title, polarity, createdAt, carriedCycles }` per-cycle, carryable |
| Tangible ask (= existing per-ritual `ManifestationRecord`) | keep `brewing/stirring/spilled`; add `releasedAt?`, `cameToPassAt?`, `seasonDecision?` |
| `Ritual` | + `type: 'working' | 'standing'`; working keeps `tangibleOutcome` as the ask; standing has neither ask nor essence link |
| Signs | existing `ManifestationResult{type:'sign'}` per ask; add cycle-level free-floating signs |
| Schedule enum | `monthly` → `per_cycle` |
| Cadence banners | same engine, re-triggered off lunar events: new-moon, new-moon +1-2, full-moon eve, dark-moon |
| Seasons table | 8 dates/year is enough: solstices + equinoxes (computable or table-driven) |
| Remove | `completionPct`, `warningLevel` escalation, lunar-month streak |

**Backfill:** existing rituals with category protection/ancestral/cleansing → `standing`; everything else → `working`. Existing manifestation records become asks under a default essence.

---

## 5. Copy deck (the prompts the app asks)

Voice: intimate, ceremonial, second person. No percentages, no warnings, no "you missed" language anywhere. "Released" is always honourable. **The word "ask" never appears on screen**; it is a data term. On screen the user only sees the words they wrote, or "what you're watching for."

### Onboarding

| Step | Prompt | Supporting copy |
|---|---|---|
| Name | What shall we call you? | Your name or craft name. This is your space. |
| Path | Tell us about your path | Helps us understand who practices with Grimoire. |
| Pillars | Your sacred pillars | Choose the areas your practice lives in. Adjust anytime. |
| Allies | Your spiritual allies | Add the deities, ancestors, or guides you work with. |
| Sky | Where does your sky begin? | Your location shapes the planetary hours and your rising sign. Skip it and we follow your device's time. |
| Standing rites | The rites that hold you | Practices that ask for nothing but tending: protection, ancestors, cleansing. We suggested a few from your pillars and allies. |

**Fork:** "Your altar is ready. Every practice serves something. Name what you're calling in now, or let it come to you." → `[Name what I'm calling in]` `[Enter the altar]`

**Empty-altar state:** "What are you calling in? Your standing rites hold the practice. When you're ready, name the essence of this moon." → `[Set the essence]`

### Setting the essence

1. Polarity: "This moon, what is the work?" → `[Invite]` something new in · `[Change]` what is · `[Release]` what no longer serves
2. Essence: "Name the essence. Not a goal. A direction. *Abundance. Peace in my home. Freedom from fear.* The tangible asks come later, in your rituals."

### Planting (New Moon)

- Notification: 🌑 "The new moon rises tonight. Plant the cycle."
- Carry: "Last moon you worked under *Abundance*. Carry it into this cycle, or set a new essence?" → `[Carry Abundance]` `[Set a new essence]`
- Workings: "Choose the rites that serve it. From your library, or make new ones. Invite work sits best in the waxing half, release work in the waning."
- The ask (label on the ritual form, replaces `tangibleOutcome` label): "What would tell you it worked? Be specific. This is the thing you'll watch come to pass."
- Sky suggestion: "The sky suggests Thursday. Jupiter's day, in Jupiter's hour, 3:12 pm." → `[Use it]` `[Pick my own]`
- Sealed: "The cycle is planted. Six rites across the coming moon. The waxing begins."

### Daily loop

- Log ritual (existing): "How did it feel?" (moods) · "Anything to note?" (optional) · cosmic stamp shown, never asked.
- Noticing a sign: "What did you notice?" (kind chips: dream · omen · encounter · symbol · number · synchronicity) → "**What is this a sign of?**" → one option per open ask in the user's own words, plus `[I'm not sure yet]` (files to the current cycle; attachable later from the sign's detail view).

### Harvest (Full Moon)

- Notification (eve): 🌕 "The moon is full tomorrow. Harvest awaits."
- Opening: "The moon is full over *Abundance*. Let's see what moved."
- One card per open ask (open = not yet came to pass, not released; resolved asks never appear again): "*The promotion lands.* Any movement?" → `[Nothing yet]` `[It's stirring]` `[It came to pass]`
  - Nothing yet → "Some things ripen slowly. Keep tending."
  - Stirring → "Noted. The work is working."
  - Came to pass → celebration → "It came to pass. Two moons from ask to arrival."
- Signs recap: "Seven signs this waxing. Read them back?"
- Closing: "The harvest is gathered. The waning half begins: release what needs releasing."

### Recalibration (dark moon)

- Notification (eve): 🌚 "The moon goes dark tomorrow. Time to close the cycle."
- Opening: "The Thunder Moon closes. Here is how you tended it: 14 days tended · 9 rites cast · 5 signs."
- If harvest was missed, its per-ask cards appear here, unremarked.
- Reflection: "One line for the cycle. What did this moon teach you?"
- Adjustment: "Anything to adjust before the next planting?"
- Close → plant: "The cycle is closed. The new moon waits." → `[Plant the next]`

### Season's turning (solstices + equinoxes)

- "The wheel turns: the summer solstice. Three asks have been open longer than a season. What's true for each?"
- Per lingering ask: "*The flat is mine.* Still wanted?" → `[Carry it on]` `[Release it]` `[It came to pass]`
- On release: "Released with honour. Letting go is also an answer."

### Yearly almanac

- "Your year as a constellation. Twelve moons. Nine workings. Four came to pass."

---

## 6. Open items (unchanged from handoff backlog)

- Sky journal + note-a-sign screens (fast path: two taps + a sentence, cosmic-stamped).
- Celestial strip config sheet (≤4 cells, persisted order).
- Self tab, global search sheet.
- Copy pass: no %, no warnings, released-with-honour language throughout.
