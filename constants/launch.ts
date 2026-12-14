// Launch gating.
//
// CIRCLE_ONLY = true  → the deployed app IS the community: the Circle opens
// directly, the tab bar is hidden, and every practice-app route (Altar,
// rituals, ceremonies, journal, planetary...) redirects to the Circle, even
// when hit by direct URL. The practice app is the secret for the later reveal.
//
// Flip to false to reveal the full app. Nothing is deleted either way.
export const CIRCLE_ONLY = true;

// Route prefixes that stay reachable while CIRCLE_ONLY is on.
const ALLOWED_PREFIXES = [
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

export function isAllowedInCircleOnly(pathname: string): boolean {
  return ALLOWED_PREFIXES.some(p => pathname === p || pathname.startsWith(p + '/') || pathname.startsWith(p + '?'));
}
