// Launch gating — one codebase, two standalone apps, chosen at build time.
//
// EXPO_PUBLIC_APP_MODE:
//   'circle'   → the deployed app IS the community. Tab bar hidden, every
//                practice route redirects to the Circle. (Current live deploy.)
//   'grimoire' → the deployed app IS the practice app, standalone. The Circle
//                tab and every circle route are hidden/redirected.
//
// The default (no env var) is 'circle' so the existing Circle deployment can
// never accidentally reveal the practice app. Local Grimoire dev and the
// Grimoire deployment set EXPO_PUBLIC_APP_MODE=grimoire (.env locally,
// project env on Vercel). Nothing is deleted in either mode.
export type AppMode = 'circle' | 'grimoire';

export const APP_MODE: AppMode =
  process.env.EXPO_PUBLIC_APP_MODE === 'grimoire' ? 'grimoire' : 'circle';

export const CIRCLE_ONLY = APP_MODE === 'circle';
export const GRIMOIRE_STANDALONE = APP_MODE === 'grimoire';

// Route prefixes that stay reachable while CIRCLE_ONLY is on.
const CIRCLE_PREFIXES = [
  '/community',
  '/circle-post',
  '/circle-profile',
  '/circle-compose',
  '/circle-admin',
  '/circle-notifications',
  '/circle-search',
  '/circle-topics',
  '/circle-settings',
  '/circle-edit-profile',
  '/circle-challenge',
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(p => pathname === p || pathname.startsWith(p + '/') || pathname.startsWith(p + '?'));
}

export function isAllowedInCircleOnly(pathname: string): boolean {
  return matchesPrefix(pathname, CIRCLE_PREFIXES);
}

/** In standalone Grimoire, circle routes are the ones locked away. */
export function isCircleRoute(pathname: string): boolean {
  return matchesPrefix(pathname, CIRCLE_PREFIXES);
}
