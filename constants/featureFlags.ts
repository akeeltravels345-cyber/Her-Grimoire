/**
 * Release gates. V1 ships the simple form (library, scheduling, moon/astro,
 * monthly intention + review, optional manifestation tracking, journal).
 * The lunar cycle engine (essences, Planting/Harvest/Recalibration) is V2:
 * flip LUNAR_CYCLES_ENABLED to bring it back. Do not delete the V2 code.
 */
export const LUNAR_CYCLES_ENABLED = false;

/**
 * Per-spell "Effectiveness, from your history" block on the library detail
 * page. Built and working, tabled from V1 by Akeel (2026-12-14) — on the
 * waiting list alongside the lunar engine. Flip to show it.
 */
export const EFFECTIVENESS_STATS_ENABLED = false;

/**
 * Demo practice seed for showing the app populated (services/demoSeed.ts).
 * Build-time: set EXPO_PUBLIC_DEMO_SEED=true (.env locally, or on a demo
 * deployment). Fills an EMPTY practice once; never touches real data.
 */
export const DEMO_SEED_ENABLED = process.env.EXPO_PUBLIC_DEMO_SEED === 'true';

/** The real app, linked from the demo's "create your account" call to action. */
export const REAL_APP_URL = 'https://grimoire-circle.vercel.app';

/** The populated demo, linked from the real app's "explore the demo" path. */
export const DEMO_APP_URL = 'https://grimoire-practice.vercel.app';

/** The public acquisition site (site/): landing page, quiz and free moon tools. Invite links point here. */
export const SITE_URL = 'https://joingrimoire.vercel.app';
