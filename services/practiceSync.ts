// Practice data tied to the user's profile (supabase/practice-sync.sql).
//
// Offline-first: AsyncStorage (localStorage on web) stays the working copy the
// app reads and writes. This module mirrors a fixed set of keys to Supabase
// under the user's id — the silent anonymous identity from first open, or the
// same id after "Secure your grimoire" adds an email (updateUser keeps the id,
// so nothing moves). Last write wins per key, by timestamp.
//
// Boot order: AppContext calls pullPracticeData() before it reads storage, so
// a fresh device hydrates from the profile. Every synced write afterwards goes
// through syncedSetItem, which debounces a push of the changed keys.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, supabaseReady } from './supabaseClient';
import { trackGrowth } from './attribution';
import {
  isMergeableKey, mergeSyncedValue, tombstoneIds, stampRecords, mergeTombstones, pruneTombstones,
  allRecordIds, isRecordArrayKey, TOMBSTONES_KEY, Tombstones,
} from './syncMerge';
import { DEMO_SEED_ENABLED } from '../constants/featureFlags';

// Keys that belong to the profile. Device-local keys (notification ids,
// data-version marker, sync meta itself) deliberately stay out.
export const SYNCED_KEYS = [
  'grimoire_rituals',
  'grimoire_categories',
  'grimoire_category_colors',
  'grimoire_deities',
  'grimoire_deity_colors',
  'grimoire_manifestations',
  'grimoire_standalone_entries',
  'grimoire_library',
  'grimoire_journal_types',
  'grimoire_moods',
  'grimoire_core_categories',
  'grimoire_monthly_snapshots',
  'grimoire_monthly_intention',
  'grimoire_monthly_intentions',
  'grimoire_onboarded',
  'grimoire_essences',
  'grimoire_cycles',
  'grimoire_deleted_rituals',
  'grimoire_profile',
  'grimoire_spell_research',
  'grimoire_image_remote',
  'grimoire_tombstones', // ids removed from any collection, so deletions reach other devices
];

const META_KEY = 'grimoire_sync_meta'; // { [key]: ISO time of last local write or applied pull }

const syncEnabled = () => supabaseReady && !DEMO_SEED_ENABLED;

let meta: Record<string, string> = {};
let metaLoaded = false;
let lastPushed: Record<string, string> = {}; // key -> meta time already uploaded
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let bootUserId: string | null = null;

async function loadMeta() {
  if (metaLoaded) return;
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    if (raw) meta = JSON.parse(raw);
  } catch {}
  metaLoaded = true;
}

function saveMeta() {
  AsyncStorage.setItem(META_KEY, JSON.stringify(meta)).catch(() => {});
}

async function currentUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * The identity practice data hangs off. Reuses an existing session (Circle's,
 * or a secured account); otherwise creates the silent anonymous identity
 * itself — sync must not depend on CIRCLE_ENABLED, which ships later.
 */
export async function ensureUserId(): Promise<string | null> {
  const existing = await currentUserId();
  if (existing) return existing;
  try {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) return null;
    return data.session?.user?.id ?? null;
  } catch {
    return null; // offline — stay purely local this boot
  }
}

/**
 * Hydrate local storage from the profile. Called by AppContext before it
 * reads storage, and again whenever the app returns to the foreground.
 *
 * Collection keys (rituals, asks, library, ...) are merged record by record
 * with services/syncMerge, so edits made on two devices both survive; when
 * the merge differs from the cloud copy, the merged blob is pushed back up.
 * Everything else keeps last-write-wins by timestamp.
 *
 * Returns the keys whose LOCAL value changed, so the caller knows whether
 * to rehydrate state from storage.
 */
export async function pullPracticeData(): Promise<string[]> {
  if (!syncEnabled()) return [];
  await loadMeta();
  const userId = await ensureUserId();
  if (!userId) return []; // offline or auth not ready — purely local this boot
  bootUserId = userId;

  const { data, error } = await supabase
    .from('practice_data')
    .select('key, value, updated_at')
    .eq('user_id', userId);
  if (error || !data) return [];

  const changed: string[] = [];
  let needsPush = false;

  // Deletions first: union both sides' tombstones so every collection below
  // is merged against the full set.
  const remoteStonesRaw = data.find(r => r.key === TOMBSTONES_KEY)?.value ?? null;
  const localStones = await readTombstones();
  let remoteStones: Tombstones | null = null;
  try { remoteStones = remoteStonesRaw ? JSON.parse(remoteStonesRaw) : null; } catch {}
  const allStones = pruneTombstones(mergeTombstones(localStones, remoteStones));
  const allStonesRaw = JSON.stringify(allStones);
  if (allStonesRaw !== JSON.stringify(localStones)) {
    try { await AsyncStorage.setItem(TOMBSTONES_KEY, allStonesRaw); } catch {}
  }
  if (allStonesRaw !== JSON.stringify(remoteStones || {})) {
    meta[TOMBSTONES_KEY] = new Date().toISOString();
    needsPush = true;
  }

  // Rituals sitting in EITHER trash are deleted too, so read both up front.
  const remoteTrash = data.find(r => r.key === 'grimoire_deleted_rituals')?.value ?? null;
  let localTrash: string | null = null;
  try { localTrash = await AsyncStorage.getItem('grimoire_deleted_rituals'); } catch {}
  const stones = tombstoneIds(localTrash, remoteTrash, allStones);

  for (const row of data) {
    if (!SYNCED_KEYS.includes(row.key)) continue;
    if (row.key === TOMBSTONES_KEY) continue; // handled above
    const localTime = meta[row.key];
    try {
      const localValue = await AsyncStorage.getItem(row.key);

      if (isMergeableKey(row.key) && localValue != null && row.value != null && localValue !== row.value) {
        const merged = mergeSyncedValue(row.key, localValue, row.value, localTime, row.updated_at, stones, allStones);
        if (merged !== null) {
          if (merged !== localValue) {
            await AsyncStorage.setItem(row.key, merged);
            changed.push(row.key);
          }
          if (merged !== row.value) {
            // The cloud is missing something we have: stamp so it pushes up.
            meta[row.key] = new Date().toISOString();
            needsPush = true;
          } else {
            meta[row.key] = row.updated_at;
            lastPushed[row.key] = row.updated_at;
          }
          continue;
        }
        // fall through to last-write-wins when the blobs cannot be merged
      }

      const remoteNewer = !localTime || (row.updated_at && row.updated_at > localTime);
      if (!remoteNewer) continue;
      if (row.value === null || row.value === undefined) {
        await AsyncStorage.removeItem(row.key);
      } else if (row.value !== localValue) {
        await AsyncStorage.setItem(row.key, row.value);
        changed.push(row.key);
      }
      meta[row.key] = row.updated_at;
      lastPushed[row.key] = row.updated_at; // already in the cloud
    } catch {}
  }
  saveMeta();
  if (needsPush) schedulePush();
  return changed;
}

async function flushPush() {
  if (!syncEnabled()) return;
  await loadMeta();
  const userId = await ensureUserId();
  if (!userId) return; // retried on the next write or auth change

  const rows: { user_id: string; key: string; value: string | null; updated_at: string }[] = [];
  for (const key of SYNCED_KEYS) {
    const stamp = meta[key];
    if (!stamp || lastPushed[key] === stamp) continue;
    let value: string | null = null;
    try { value = await AsyncStorage.getItem(key); } catch {}
    rows.push({ user_id: userId, key, value, updated_at: stamp });
  }
  if (rows.length === 0) return;

  const { error } = await supabase.from('practice_data').upsert(rows, { onConflict: 'user_id,key' });
  if (!error) rows.forEach(r => { lastPushed[r.key] = r.updated_at; });
}

export function schedulePush(delayMs = 3000) {
  if (!syncEnabled()) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; flushPush().catch(() => {}); }, delayMs);
}

async function readTombstones(): Promise<Tombstones> {
  try {
    const raw = await AsyncStorage.getItem(TOMBSTONES_KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

async function addTombstones(removed: Record<string, string[]>, nowISO: string) {
  const buckets = Object.keys(removed).filter(k => removed[k].length > 0);
  if (buckets.length === 0) return;
  const stones = await readTombstones();
  for (const bucket of buckets) {
    stones[bucket] = stones[bucket] || {};
    for (const id of removed[bucket]) stones[bucket][id] = nowISO;
  }
  await AsyncStorage.setItem(TOMBSTONES_KEY, JSON.stringify(pruneTombstones(stones)));
  meta[TOMBSTONES_KEY] = nowISO;
}

// What the app's in-memory state was last loaded from (or last wrote), per
// collection key. Writes are diffed against THIS, not against storage, so a
// pull that lands between a state load and a write cannot be misread as the
// user deleting or reverting something.
const syncBase: Record<string, string> = {};

/** Call right before state is (re)loaded from storage. */
export async function rebaseSync(): Promise<void> {
  for (const key of SYNCED_KEYS) {
    if (!isRecordArrayKey(key)) continue;
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw == null) delete syncBase[key]; else syncBase[key] = raw;
    } catch {}
  }
}

// Writes are applied one at a time: each compares against what is stored,
// so two overlapping writes of the same key must not interleave.
let writeChain: Promise<void> = Promise.resolve();

async function writeSynced(key: string, value: string): Promise<void> {
  if (!SYNCED_KEYS.includes(key)) { await AsyncStorage.setItem(key, value); return; }
  let prev: string | null = null;
  try { prev = await AsyncStorage.getItem(key); } catch {}
  const now = new Date().toISOString();

  let toStore = value;
  let removed: Record<string, string[]> = {};
  if (isRecordArrayKey(key)) {
    const stamped = stampRecords(key, syncBase[key] ?? null, value, prev, now);
    syncBase[key] = value; // the state's view, as of this write
    if (stamped) {
      removed = stamped.removed;
      // Nothing changed: leave storage and the timestamp alone. Re-stamping
      // an unchanged blob on every launch made a stale device look newest
      // and let it overwrite edits made elsewhere.
      if (stamped.value === null && Object.keys(removed).length === 0) return;
      if (stamped.value !== null) toStore = stamped.value;
      else toStore = prev ?? value;
    }
  }
  if (toStore === prev) {
    if (Object.keys(removed).length === 0) return;
  } else {
    await AsyncStorage.setItem(key, toStore);
  }
  await loadMeta();
  await addTombstones(removed, now);
  meta[key] = now;
  saveMeta();
  schedulePush();
}

/**
 * The write path for every synced key: persist locally, stamp what changed
 * (per record for collections), remember what was removed, and queue a push
 * to the profile. A write that changes nothing is a no-op.
 */
export function syncedSetItem(key: string, value: string): Promise<void> {
  const run = writeChain.then(() => writeSynced(key, value));
  writeChain = run.catch(() => {});
  return run;
}

/**
 * Clear All Data: tombstone every record first, so the wipe reaches the
 * user's other devices instead of being refilled by them on the next sync.
 */
export async function tombstoneAllLocal(): Promise<void> {
  if (!syncEnabled()) return;
  await loadMeta();
  const now = new Date().toISOString();
  const removed: Record<string, string[]> = {};
  // Only what Clear All Data actually empties. Categories, deities and
  // journal types are reset to defaults, not removed.
  const WIPED = ['grimoire_rituals', 'grimoire_manifestations', 'grimoire_standalone_entries', 'grimoire_library', 'grimoire_essences', 'grimoire_cycles', 'grimoire_deleted_rituals'];
  for (const key of WIPED) {
    try {
      const ids = allRecordIds(await AsyncStorage.getItem(key));
      if (ids.length > 0) removed[key] = ids;
    } catch {}
  }
  await addTombstones(removed, now);
  saveMeta();
}

/** Push everything local that has ever been stamped — used once after load. */
export function schedulePushAll() {
  schedulePush(1500);
}

/** Mark every synced key dirty from current local values (first-run baseline). */
export async function stampAllLocal(): Promise<void> {
  if (!syncEnabled()) return;
  await loadMeta();
  const now = new Date().toISOString();
  let stamped = false;
  for (const key of SYNCED_KEYS) {
    if (meta[key]) continue; // already tracked
    try {
      const v = await AsyncStorage.getItem(key);
      if (v !== null) { meta[key] = now; stamped = true; }
    } catch {}
  }
  if (stamped) { saveMeta(); schedulePush(); }
}

/** Remove the profile's cloud copy — called from clearAllData. */
export async function clearRemotePracticeData(): Promise<void> {
  if (!syncEnabled()) return;
  const userId = await currentUserId();
  if (!userId) return;
  // The tombstones row stays: it is what tells other devices about the wipe.
  try { await supabase.from('practice_data').delete().eq('user_id', userId).neq('key', TOMBSTONES_KEY); } catch {}
  const stonesStamp = meta[TOMBSTONES_KEY];
  meta = stonesStamp ? { [TOMBSTONES_KEY]: stonesStamp } : {};
  lastPushed = {};
  saveMeta();
  if (stonesStamp) schedulePush(500);
}

/**
 * Permanently delete the signed-in account and its cloud data (Supabase RPC
 * delete_my_account, see supabase/delete-account.sql), then sign out.
 * Returns an error message, or null on success. The caller clears local data.
 */
export async function deleteAccount(): Promise<string | null> {
  if (!syncEnabled()) return 'Accounts are not available in this build.';
  try {
    const userId = await currentUserId();
    if (userId) {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return 'We could not delete your account just now. Check your connection and try again.';
    }
    meta = {};
    lastPushed = {};
    saveMeta();
    try { await supabase.auth.signOut(); } catch {}
    return null;
  } catch {
    return 'We could not delete your account just now. Check your connection and try again.';
  }
}

/**
 * "Secure your grimoire": attach an email + password to the CURRENT identity.
 * updateUser keeps the same user id, so all practice data and Circle activity
 * stay attached. Returns an error message, or null on success.
 */
export async function secureWithEmail(email: string, password: string): Promise<string | null> {
  if (!supabaseReady) return 'Connection is not configured.';
  try {
    const { error: emailErr } = await supabase.auth.updateUser({ email: email.trim() });
    if (emailErr) return emailErr.message;
    const { error: passErr } = await supabase.auth.updateUser({ password });
    if (passErr) return passErr.message;
    trackGrowth('secured');
    return null;
  } catch (e: any) {
    return e?.message || 'Network error. Check your connection and try again.';
  }
}

// When the signed-in user CHANGES (signing into an existing account on a new
// device), the state already in memory belongs to the old identity: pull the
// new profile's data and reload so the app rehydrates from it.
if (typeof window !== 'undefined' && supabaseReady && !DEMO_SEED_ENABLED) {
  supabase.auth.onAuthStateChange((event, session) => {
    const uid = session?.user?.id ?? null;
    if (event === 'SIGNED_IN' && uid && bootUserId && uid !== bootUserId) {
      meta = {}; // remote wins wholesale for a different identity
      saveMeta();
      // The old identity's deletions must not be applied to this account.
      AsyncStorage.removeItem(TOMBSTONES_KEY).catch(() => {});
      pullPracticeData()
        .then(() => {
          // @ts-ignore web-only full refresh; native rehydrates next launch
          if (typeof location !== 'undefined' && location.reload) location.reload();
        })
        .catch(() => {});
    } else if (event === 'SIGNED_IN' && uid) {
      schedulePush();
    }
  });
}
