// Launch gating — retired 2026-12-17.
//
// Grimoire is the app. The Circle is a community component inside it (the
// Community tab), never the main thing. There is no circle-only mode and no
// route gating in either direction; the community's own sign-in lives inside
// the Community tab (CircleAuthGate), nowhere else.
//
// EXPO_PUBLIC_APP_MODE is no longer read. These exports remain only so any
// stale import keeps compiling; both are permanently false.
export const CIRCLE_ONLY = false;
export const GRIMOIRE_STANDALONE = false;

// The Circle community ships after launch. While this is false the Community
// tab is hidden, Circle routes bounce home, and no Supabase session, profile,
// socket or push registration is created at startup. Flip to true to launch
// the Circle (also un-hide the tab in app/(tabs)/_layout.tsx if still gated).
export const CIRCLE_ENABLED = false;
