# Grimoire functionality audit — December 17, 2026

Full sweep of every screen, button, and flow: 5 tab screens, 24 stack screens, 11 Circle screens, 6 contexts, 10 services. Four parallel audits, findings verified against source with file:line references. Severity: **BROKEN** (does the wrong thing or nothing while claiming success), **INCOMPLETE** (flow exists but doesn't finish), **DEAD CODE**, cosmetic.

---

## 1. The ten things that must be fixed before launch

1. **Onboarding never runs for new users.** `isOnboarded` defaults to `true` and first load writes the flag as true (a leftover "DEVELOPMENT" shortcut). A fresh install lands straight on the dashboard with no name, no path, no core categories. `contexts/AppContext.tsx:563, 706-714`.

2. **A data-version bump erases user data.** If `grimoire_data_version` ≠ '4', load deletes rituals, manifestations and journal entries, then returns early; the save effects then overwrite the rest (library, intentions, cycles) with defaults. There is no migration, only deletion. Any future version change wipes every existing user. `AppContext.tsx:578-593, 732-747`.

3. **"Keep History" deletes the history.** Journal entries live on the ritual object; deleting the ritual deletes them, and the kept manifestation is removed by the orphan cleanup on next launch. "Keep History" ≡ "Delete All". `AppContext.tsx:1165-1180, 988-1011`; called from `rituals.tsx:377,413,481` and `ritual/[id].tsx:245,281,350`.

4. **Logging a sign from a repeat ritual silently saves nothing.** `addManifestationResult(ritualId)` matches `m.ritualId`, which only holds the FIRST instance's id. From any later instance of a series/group, nothing saves — but the "Sign recorded!" celebration still plays. `add-manifestation.tsx:64`, `AppContext.tsx:1293-1311`.

5. **Add to Practice has a hard dead end.** Tapping any schedule chip nulls `scheduledDate`, the calendar only renders when a date is set, so the picker vanishes and Schedule stays disabled forever. `add-to-practice.tsx:212, 295`.

6. **Month review poisons month history.** Reviewing the current month writes an all-zero stub snapshot; when the month rolls over, the archiver sees it as done and never fills the real numbers. Separately, snapshot stats filter on the dead `r.category` field, so core-category stats and streaks are ALWAYS 0. `month-review.tsx:29, 62-63`, `AppContext.tsx:1506-1581, 1618-1649`.

7. **Five profile toggles do nothing.** Daily Reminder, Ritual Reminders, Moon Alerts, Planetary Hour Alerts and Haptic Feedback write `grimoire_settings`, which nothing reads. Daily/moon/planetary notifications don't exist at all; ritual reminders fire regardless of the switch; haptics run unconditionally. `profile.tsx:414-510`.

8. **The old `category` vs new `categories[]` field split breaks three screens.** Library spell detail reads/writes the removed singular field (hero icon, tag and category editing broken — `library-ritual/[id].tsx:85,108,166`); journal entry view/edit uses the removed `mood` field so moods never display and edits write a dead field (`journal-entry/[id].tsx:70-96,229`); monthly-intention creates rituals with the old field (`monthly-intention.tsx:154-164`).

9. **CircleBoot runs the whole Circle for every user at launch, even with the tab hidden.** Anonymous Supabase sign-in, auto-created "Practitioner" profile (it runs BEFORE onboarding writes the name), 14-table hydrate, realtime presence, and the iOS notification permission prompt — on first launch, for a feature the user can't see. Also: a daily server cron pushes "/community" to old users. `app/_layout.tsx:14-33`, `services/communityStore.ts:299`, `supabase/migration-push.sql:63-74`.

10. **Anonymous sign-out loses the account forever.** An anonymous user who taps Sign out has no email/password to return with; posts, friends (and possibly the admin role — the first profile inserted becomes admin, `seed-and-harden.sql:7-17`) are orphaned. No email-linking upgrade path exists. `communityStore.ts:331-336`.

---

## 2. Broken (does the wrong thing)

### Practice app
- **Schedule tab filter + search filter nothing.** Both feed a `filtered` array that is never rendered; week/month views use the unfiltered map. The UI responds, the list doesn't. `rituals.tsx:308-342, 736-776, 911-956`.
- **Journal empty-state trap.** Selecting Rituals/Personal (or tapping Dreams/Encounters) when that tab is empty replaces the whole screen, tab chips included — no way back until you write an entry. `journal.tsx:280-301, 351-356, 386-395`.
- **Extending a multi-day ritual mutates state directly and never saves or renders.** `ritual/[id].tsx:194`.
- **Results card can open "Ritual not found"** (kept manifestations point at deleted rituals). `rituals.tsx:1016`.
- **Undated "as needed" rituals appear nowhere** (only in the unrendered `filtered`). `rituals.tsx:308-319`.
- **"Archive Manifestation?" copy lies** — it permanently deletes; there is no archive. `rituals.tsx:997-1005`.
- **Notification taps go nowhere.** Reminders carry `{ritualId}` / `{screen:…}` but the router only follows `data.url`. Every tap just opens the app. `AppContext.tsx:384,462-500` vs `circlePush.ts:48-51`.
- **Notification scheduling race + iOS 64-notification cap.** Every ritual change rewrites `grimoire_notification_ids` concurrently with the cadence writer; overlapping runs orphan notifications. A daily series alone (31×3) exceeds iOS's 64 pending limit. `AppContext.tsx:720-762`.
- **`addRitual` always creates a manifestation for standing rituals** though the auto-effect deliberately skips them. `AppContext.tsx:1104` vs `921`.

### Circle
- **hydrate() ignores every Supabase error**: backend down → empty arrays + `hydrated:true` → false "The circle is quiet" (and a realtime blip can wipe loaded data); a thrown error → skeletons forever. No error state, no retry. `communityStore.ts:400-515`.
- **initAuth double-fires** (getSession + onAuthStateChange race): flashes of the sign-in/welcome forms, double hydrate, double push registration. `communityStore.ts:312-313`.
- **Profile-fetch error treated as "no profile"** → duplicate-key insert → existing member stuck on the welcome form until restart. `communityStore.ts:292`.
- **Native push registration never succeeds** — `projectId` is the placeholder "SET-BY-EAS-INIT"; the throw is swallowed. `circlePush.ts:33-39`, `app.json:68`.
- **Only the community tab is auth-gated.** Compose/post/profile/settings render signed-out; writes fail silently. `CircleAuthGate` mounted only at `community.tsx:593`.
- **`profiles.select('*')` ships every member's first name, DOB, push token and country to every client** — contradicts "never shown publicly". `communityStore.ts:404` + RLS `using(true)`.
- **Realtime channels never unsubscribe**; presence tracks the old user after sign-out. `communityStore.ts:372-398`.
- **Deep-link dead ends without back buttons**: removed/old post ("drifted away"), challenge not-found, admin "door is for the keepers". `circle-post/[id].tsx:26-31`, `circle-challenge/[id].tsx:67-73`, `circle-admin.tsx:54-60`.
- **Compose failure loses the user's text silently**; comment drafts likewise. `circle-compose.tsx:55-57`, `circle-post/[id].tsx:41-46`.
- **"N new posts" pill can never appear** (lastSeenPostsAt starts 0, only set by the pill itself). `community.tsx:229-248`.
- **Challenge audio keeps playing after leaving the screen** (never unloaded). `circle-challenge/[id].tsx:86-99`.
- **Change-password for anonymous users** (no email) fails or creates an unusable credential. `communityStore.ts:740-745`, `circle-settings.tsx:56-67`.
- **Likely broken native uploads**: `fetch(uri).blob()` commonly yields 0-byte files on RN; Supabase recommends ArrayBuffer. `communityStore.ts:641,872,890`.
- **Stale seed data**: prompts covered 14 days from seeding (daily question stuck on fallback; daily cron pushes nothing useful), all seeded challenges show FINISHED, Events "Upcoming" is empty. `seed-and-harden.sql:32-58`.

---

## 3. Incomplete flows

- **Form validation never runs.** `useForm.validate()` only fires in `handleSubmit`, which no screen calls — all inline error messages and length limits are dead. `hooks/useForm.ts`.
- **Every modal discards typed input on close with no warning** (9 screens).
- **"Save to Library" doesn't link the just-created ritual** to the new library entry (shows 0 instances). `add-ritual.tsx:207-249`.
- **Editing a series instance**: schedule-type changes don't regenerate the series; outcome edits don't update the manifestation. Reschedule creates a whole NEW series + manifestation. `ritual/[id].tsx:156-229`.
- **Future-month rituals never get a manifestation** (creation only covers current/past months, nothing backfills). `AppContext.tsx:1111-1121`.
- **Deleting categories/deities leaves dangling references everywhere**; no in-use check, no confirmation in manage screens, duplicate/empty ids possible. `AppContext.tsx:1364-1385`, `manage-categories.tsx:54-102`, `manage-deities.tsx:53-101`.
- **Undo on a completed ritual** doesn't remove the journal entry or decrement `timesPerformed`. `ritual/[id].tsx:451`.
- **Deleting a ritual journal entry** doesn't revert completion. `journal-entry/[id].tsx:117-121`.
- **Spell research rows aren't tappable** and there's no "add to library" path despite the promise. `spell-research.tsx:111-135`.
- **Home "Completed"/"Missed"/core-category rows** all open the Rituals tab unfiltered, in whatever segment was last used. `index.tsx:847-916`.
- **`focusDate` (library "View" button) sets a day no view scrolls to.** `rituals.tsx:196-209`.
- **Moon/Planets deep-link param only applies when it changes** (second tap does nothing). `index.tsx:528-577`, `planetary.tsx:75-102`.
- **Month history misses months the app wasn't opened in**; only previous month archives, only on load. `AppContext.tsx:1569-1581`.
- **Monthly-intention date pills always run today+60** regardless of the month being planned; one-time rituals get no date. `monthly-intention.tsx:29-39,453,487`.
- **Onboarding niggles**: deity added without color; typing the suggested "Hecate" duplicates the default id; "Other" tradition can save empty. `onboarding.tsx:204,229-234`.
- **Privacy policy is inaccurate**: claims "data never leaves your phone / no servers" while the Circle signs into Supabase and syncs a profile; mentions moon alerts that don't exist; dated May 2025. `privacy-policy.tsx:9,46-78`. **App Store reviewers read this.**
- **Anonymous users never accept the community agreement** (silent profile creation skips the checkbox) — relevant to App Store UGC rule 1.2. `communityStore.ts:300-302`.
- **Report flow sends empty reason; no report/delete for comments; block is instant with no undo anywhere.** `circle-post/[id].tsx:89-107`.
- **Circle "Copy link" points at grimoire-circle.vercel.app** (no universal links configured). `circle-post/[id].tsx:125`.
- **The lunar cycle engine still runs hourly** (creates cycles, increments essence counters) even with the V2 flag off — harmless but accumulating state. `AppContext.tsx:768-795`.

---

## 4. Dead code to delete (or revive deliberately)

| What | Evidence |
|---|---|
| `contexts/AppContextProvider.tsx` + `RitualsContext` + `CategoriesContext` + `DeitiesContext` | Never mounted; AppContextProvider's `useApp()` returns no-op stubs — dangerous if ever imported by mistake |
| `services/notificationService.ts` | Second notification system, zero importers |
| Achievements feature (`achievementService`, `AchievementBadge/Screen/Toast`, `StreakerCelebrationModal`) | Zero importers; also has a TS-invalid interface and filters on a status ('manifested') the app doesn't use |
| `app/manifestation/[id].tsx` | Registered but nothing navigates to it (its deps `SpilledExplanationModal`, `LoadingSkeleton` ride along) |
| `app/(tabs)/tracker.tsx` | Hidden tab, nothing links to it; its "Done" also skips journal/count updates (third, inconsistent completion path) |
| `Tabs.Screen name="manifestations"` | Declared for a file that doesn't exist — source of the console warning. `(tabs)/_layout.tsx:91-94` |
| Orphan components (16) | CauldronStats, ColorPickerModal, DataVisualization, DatePickerModal, ManifestationDashboardCard/Insights/ProgressChart, PracticeOverview, PracticeProgressChart, ProgressiveDisclosureSection, QuickDateSelector, SelectionModal, SignBreakdown + the achievement set; hook `useThemeColor` |
| `app/(tabs)/rituals.tsx.bak` | Stray file in the routes folder |
| `compose challengeId` param + CHECK-IN header | Nothing navigates with it; posts never get challenge_id. `circle-compose.tsx:16-91` |
| `stopSchedule` in AppContext | Wait — `ritual/[id]` calls it; the state-layer audit flagged `AppContext.tsx:1239` as uncalled. Verify before deleting. |

---

## 5. Build & platform risks

- **`.env` ships `EXPO_PUBLIC_DEMO_SEED=true` and is NOT in .gitignore's env rules** — the next export/EAS build from this folder ships the demo seed unless flipped. (The current live dist was built with it deliberately.)
- **Dependency mismatch**: expo 54.0.35 alongside SDK-53-era expo-router 5.0.7 / expo-notifications 0.31.5 / react-native 0.79.3. Will bite the EAS iOS build.
- **`app.json` projectId placeholder** breaks native push (see §1.9/§2).
- **No Android notification channel for ritual reminders** (only "circle"); Android 13+ needs one before the permission prompt.
- **`circlePush.setNotificationHandler` overrides the app handler** and silences sound for ritual reminders.
- **SEASON_TABLE ends 2030** — solstice/equinox markers silently disappear after that (handled, but a time bomb).
- **Eclipse list is hardcoded "2026" and all three dates are already past.** `planetary.tsx:55-59`.
- **Three different completion paths behave differently** (Home → log screen; Rituals check → quick-log + journal; tracker Done → status only).
- **`clearAllData` leaves `grimoire_demo_seeded` behind** — after clearing, the demo seed can't re-run but stale flag remains; demo data is otherwise clearable by the user (Profile → Clear All Practice Data).

---

## 6. Suggested fix order to finish the app

**Phase 1 — data safety & first-run (do before anything else)**
1. Onboarding flag default (§1.1) · 2. Data-version migration instead of wipe (§1.2) · 3. Keep History actually keeping history (§1.3) · 4. Manifestation matching for series/groups (§1.4).

**Phase 2 — visible dead ends**
5. Add to Practice schedule chips (§1.5) · 6. Schedule filter/search render the filtered list · 7. Journal empty-state trap · 8. Month review/snapshot stats (§1.6) · 9. Profile toggles: wire them or remove them (§1.7) · 10. Old-field bugs: library category, journal mood, monthly-intention (§1.8).

**Phase 3 — Circle hardening (before the tab is unhidden)**
11. Gate CircleBoot while hidden; pause the daily cron · 12. initAuth race + error-vs-no-profile fix · 13. hydrate error states + retry · 14. Anonymous sign-out protection + email linking · 15. Gate all circle routes, not just the tab · 16. Trim the profiles select (privacy) · 17. Fresh prompts/challenges/events seed.

**Phase 4 — store readiness**
18. Real EAS projectId + dependency alignment · 19. Privacy policy rewrite (Supabase, no moon alerts) · 20. Community agreement for silent joins · 21. Notification deep links + iOS 64-cap batching + Android channel · 22. Demo seed off in .env for customer builds.

**Phase 5 — cleanup**
23. Delete dead code (§4) · 24. Cosmetics (em-dash literal `rituals.tsx:1183`, "Powered by OnSpace.AI" on +not-found, eclipse dates, raw experience-level id on profile, etc.).
