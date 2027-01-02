// Where a new member came from, and the two growth events the app reports.
//
// The acquisition site (site/) links here with ?utm_source=...&aid=... . The
// first values seen are stored once on the device. When onboarding finishes we
// record one anonymous "signup" event carrying that source, so the scoreboard
// can tell which post, page or invite brought her. No names, emails or
// practice content are ever sent. Demo builds report nothing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient';
import { DEMO_SEED_ENABLED } from '../constants/featureFlags';

const ATTR_KEY = 'grimoire_attribution';
const SENT_KEY = 'grimoire_growth_sent';

export interface Attribution {
  aid: string;
  source: string;
  medium?: string | null;
  campaign?: string | null;
  content?: string | null;
  ref?: string | null;
  at: string;
}

const clip = (s: string | null | undefined, n: number) => (s ? String(s).slice(0, n) : null);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

/** Read the landing URL once (web) and remember the first source. Safe to call on every boot. */
export async function captureAttribution(): Promise<Attribution | null> {
  try {
    const existing = await AsyncStorage.getItem(ATTR_KEY);
    if (existing) return JSON.parse(existing);

    let q: URLSearchParams | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined') q = new URLSearchParams(window.location.search);

    const attr: Attribution = {
      aid: clip(q?.get('aid'), 64) || newId(),
      source: clip(q?.get('utm_source'), 60) || (q?.get('ref') ? 'invite' : Platform.OS === 'web' ? 'direct' : Platform.OS),
      medium: clip(q?.get('utm_medium'), 60),
      campaign: clip(q?.get('utm_campaign'), 80),
      content: clip(q?.get('utm_content') || q?.get('via') || q?.get('profile'), 80),
      ref: clip(q?.get('ref'), 40),
      at: new Date().toISOString(),
    };
    await AsyncStorage.setItem(ATTR_KEY, JSON.stringify(attr));
    return attr;
  } catch {
    return null;
  }
}

/** Report a growth event once per device. Never throws, never blocks the UI. */
export async function trackGrowth(name: 'signup' | 'secured' | 'invite_share'): Promise<void> {
  if (DEMO_SEED_ENABLED || !SUPABASE_ANON_KEY) return;
  try {
    const sentRaw = await AsyncStorage.getItem(SENT_KEY);
    const sent: string[] = sentRaw ? JSON.parse(sentRaw) : [];
    if (name !== 'invite_share' && sent.includes(name)) return;

    const attr = (await captureAttribution()) || { aid: newId(), source: 'unknown', at: '' };
    const res = await fetch(`${SUPABASE_URL}/rest/v1/growth_events`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        name,
        aid: attr.aid,
        source: attr.source,
        medium: attr.medium ?? null,
        campaign: attr.campaign ?? null,
        content: attr.content ?? null,
        ref: attr.ref ?? null,
        path: Platform.OS === 'web' ? '/app' : `/${Platform.OS}`,
      }),
    });
    if (res.ok && name !== 'invite_share') {
      await AsyncStorage.setItem(SENT_KEY, JSON.stringify([...sent, name]));
    }
  } catch {
    // Offline or table missing: try again on the next natural trigger.
  }
}

/** The personal invite link a member can pass on. Carries only her anonymous id. */
export async function inviteLink(siteUrl: string): Promise<string> {
  const attr = await captureAttribution();
  const code = (attr?.aid || newId()).slice(-10);
  return `${siteUrl}/?utm_source=invite&ref=${encodeURIComponent(code)}`;
}
