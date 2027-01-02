/**
 * Per-key merging for practice sync.
 *
 * Whole-blob last-write-wins loses data the moment two devices both change a
 * list key: the later push replaces the earlier one wholesale. For the keys
 * that are collections, this module merges the local and remote blobs record
 * by record instead, so a ritual completed on the phone and an edit made on
 * the web both survive.
 *
 * Records are unioned by id. Each record carries `_u`, the time it last
 * changed (stamped in practiceSync.stampRecords), so when both sides hold the
 * same record the one edited LATER wins, whichever device wrote its blob
 * last. A record with no `_u` has not changed since stamping began, so a
 * stamped copy beats it.
 *
 * Deletions propagate through tombstones (grimoire_tombstones): every id
 * removed from a collection is remembered with the time it was removed, and
 * a record only survives a tombstone when it changed AFTER it (a restore
 * from trash, say). Without one, a record present on only one side is kept.
 */

type AnyRec = Record<string, any>;

function parseArr(raw: string | null | undefined): AnyRec[] | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : null;
  } catch { return null; }
}

function unionStrings(a?: string[], b?: string[]): string[] | undefined {
  if (!a && !b) return undefined;
  return Array.from(new Set([...(a || []), ...(b || [])])).sort();
}

function unionById(a?: AnyRec[], b?: AnyRec[]): AnyRec[] | undefined {
  if (!a && !b) return undefined;
  const out: AnyRec[] = [...(a || [])];
  const seen = new Set(out.map(r => String(r.id)));
  for (const r of b || []) {
    if (!seen.has(String(r.id))) { out.push(r); seen.add(String(r.id)); }
  }
  return out;
}

const MANIF_RANK: Record<string, number> = { brewing: 0, stirring: 1, spilled: 2 };

/** Merge two versions of the SAME record; `base` comes from the newer blob. */
function mergeRecord(key: string, base: AnyRec, other: AnyRec): AnyRec {
  if (key === 'grimoire_rituals') {
    const merged: AnyRec = { ...base };
    const cd = unionStrings(base.completedDates, other.completedDates);
    const sd = unionStrings(base.skippedDates, other.skippedDates);
    if (cd) merged.completedDates = cd;
    if (sd) merged.skippedDates = sd;
    const journal = unionById(base.journal, other.journal);
    if (journal) {
      journal.sort((x, y) => String(x.date || '').localeCompare(String(y.date || '')));
      merged.journal = journal;
    }
    if (base.timesPerformed !== undefined || other.timesPerformed !== undefined) {
      merged.timesPerformed = Math.max(base.timesPerformed || 0, other.timesPerformed || 0);
    }
    if (other.lastPerformed && (!base.lastPerformed || other.lastPerformed > base.lastPerformed)) {
      merged.lastPerformed = other.lastPerformed;
    }
    return merged;
  }
  if (key === 'grimoire_manifestations') {
    const merged: AnyRec = { ...base };
    const results = unionById(base.results, other.results);
    if (results) merged.results = results;
    // Progress never goes backwards: came-to-pass on one device survives a
    // stale blob from the other.
    // ...unless both copies are stamped: then the later edit is the truth,
    // so undoing a grant on one device is not reverted by the other.
    const bothStamped = !!base._u && !!other._u;
    if (!bothStamped && (MANIF_RANK[other.status] ?? 0) > (MANIF_RANK[base.status] ?? 0)) {
      merged.status = other.status;
      if (other.cameToPassAt && !merged.cameToPassAt) merged.cameToPassAt = other.cameToPassAt;
    }
    if (other.releasedAt && !merged.releasedAt) merged.releasedAt = other.releasedAt;
    return merged;
  }
  return base;
}

/** Tombstones: collection key (or `key#nested`) -> record id -> ISO time removed. */
export type Tombstones = Record<string, Record<string, string>>;

export const TOMBSTONES_KEY = 'grimoire_tombstones';
/** Nested lists whose removals are tracked too: signs on an ask, journal on a ritual. */
export const NESTED_LISTS: Record<string, string> = {
  grimoire_rituals: 'journal',
  grimoire_manifestations: 'results',
};

const recTime = (rec: AnyRec, blobTime: number): number => {
  const t = rec && rec._u ? Date.parse(rec._u) : NaN;
  return isNaN(t) ? blobTime : t;
};

/** Union two tombstone sets, keeping the later removal time per id. */
export function mergeTombstones(a: Tombstones | null, b: Tombstones | null): Tombstones {
  const out: Tombstones = {};
  for (const src of [a, b]) {
    if (!src || typeof src !== 'object') continue;
    for (const key of Object.keys(src)) {
      const ids = src[key];
      if (!ids || typeof ids !== 'object') continue;
      out[key] = out[key] || {};
      for (const id of Object.keys(ids)) {
        if (!out[key][id] || ids[id] > out[key][id]) out[key][id] = ids[id];
      }
    }
  }
  return out;
}

function mergeRecordArrays(
  key: string,
  newer: AnyRec[], newerTime: number,
  older: AnyRec[], olderTime: number,
  trashStones?: Map<string, number>,
  stones?: Tombstones,
): AnyRec[] {
  const isRec = (r: any) => r && typeof r === 'object' && r.id !== undefined;
  // Lists of plain values (moods) have no ids to merge by: newer blob wins.
  if (!newer.every(isRec) || !older.every(isRec)) return newer;

  const olderById = new Map(older.map(r => [String(r.id), r]));
  const out: AnyRec[] = [];
  const seen = new Set<string>();
  for (const rec of newer) {
    const id = String(rec.id);
    seen.add(id);
    const counterpart = olderById.get(id);
    if (!counterpart) { out.push(rec); continue; }
    // The copy edited later is the base, whichever blob it sits in.
    // An unstamped copy has not changed since stamping began, so a stamped
    // copy always beats it; two unstamped copies fall back to blob times.
    const recWins = rec._u && counterpart._u
      ? recTime(rec, newerTime) >= recTime(counterpart, olderTime)
      : rec._u ? true : counterpart._u ? false : true;
    out.push(recWins ? mergeRecord(key, rec, counterpart) : mergeRecord(key, counterpart, rec));
  }
  for (const rec of older) {
    const id = String(rec.id);
    if (!seen.has(id)) out.push(rec);
  }

  const mine = stones?.[key];
  const nestedField = NESTED_LISTS[key];
  const nestedStones = nestedField ? stones?.[key + '#' + nestedField] : undefined;
  const changedAt = (r: AnyRec) => (r._u ? Date.parse(r._u) || 0 : 0);

  return out
    .filter(r => {
      const id = String(r.id);
      // Removed on some device, and not changed since: stays removed.
      const removed = mine?.[id] ? Date.parse(mine[id]) : NaN;
      if (!isNaN(removed) && removed >= changedAt(r)) return false;
      // Sitting in someone's trash (rituals), unless restored afterwards.
      const trashed = trashStones?.get(id);
      if (trashed !== undefined && trashed >= changedAt(r)) return false;
      return true;
    })
    .map(r => {
      if (!nestedField || !nestedStones || !Array.isArray(r[nestedField])) return r;
      const kept = r[nestedField].filter((n: AnyRec) => !(n && nestedStones[String(n.id)]));
      return kept.length === r[nestedField].length ? r : { ...r, [nestedField]: kept };
    });
}

// Keys merged as arrays of { id } records.
const RECORD_ARRAY_KEYS = new Set([
  'grimoire_rituals',
  'grimoire_manifestations',
  'grimoire_standalone_entries',
  'grimoire_library',
  'grimoire_categories',
  'grimoire_deities',
  'grimoire_journal_types',
  'grimoire_moods',
  'grimoire_essences',
  'grimoire_cycles',
  'grimoire_deleted_rituals',
]);

// Keys merged as flat objects: union of keys, newer blob wins a conflict.
const MAP_KEYS = new Set([
  'grimoire_category_colors',
  'grimoire_deity_colors',
  'grimoire_image_remote',
  'grimoire_monthly_snapshots',
  'grimoire_monthly_intentions',
]);

export function isMergeableKey(key: string): boolean {
  return RECORD_ARRAY_KEYS.has(key) || MAP_KEYS.has(key);
}

/** Ritual ids sitting in either side's trash, with the time they were deleted. */
export function tombstoneIds(localTrashRaw: string | null, remoteTrashRaw: string | null, stones?: Tombstones): Map<string, number> {
  const ids = new Map<string, number>();
  const goneBundles = stones?.['grimoire_deleted_rituals'] || {};
  for (const raw of [localTrashRaw, remoteTrashRaw]) {
    for (const bundle of parseArr(raw) || []) {
      // A bundle that was restored or emptied on some device no longer counts.
      if (goneBundles[String(bundle.id)]) continue;
      const at = Date.parse(bundle.deletedAt || '') || 0;
      for (const r of bundle.rituals || []) {
        const id = String(r.id);
        if (!ids.has(id) || at > ids.get(id)!) ids.set(id, at);
      }
    }
  }
  return ids;
}

/**
 * Merge the local and remote values of one synced key. Returns the merged
 * JSON string, or null when the inputs cannot be merged (caller falls back
 * to last-write-wins).
 */
export function mergeSyncedValue(
  key: string,
  localRaw: string,
  remoteRaw: string,
  localTimeISO: string | undefined,
  remoteTimeISO: string | undefined,
  tombstones?: Map<string, number>,
  stones?: Tombstones,
): string | null {
  const localTime = localTimeISO ? Date.parse(localTimeISO) : 0;
  const remoteTime = remoteTimeISO ? Date.parse(remoteTimeISO) : 0;
  const localNewer = localTime >= remoteTime;

  if (RECORD_ARRAY_KEYS.has(key)) {
    const local = parseArr(localRaw);
    const remote = parseArr(remoteRaw);
    if (!local || !remote) return null;
    const trash = key === 'grimoire_rituals' ? tombstones : undefined;
    const merged = localNewer
      ? mergeRecordArrays(key, local, localTime, remote, remoteTime, trash, stones)
      : mergeRecordArrays(key, remote, remoteTime, local, localTime, trash, stones);
    return JSON.stringify(merged);
  }

  if (MAP_KEYS.has(key)) {
    let local: AnyRec, remote: AnyRec;
    try {
      local = JSON.parse(localRaw);
      remote = JSON.parse(remoteRaw);
    } catch { return null; }
    if (!local || !remote || Array.isArray(local) || Array.isArray(remote)
      || typeof local !== 'object' || typeof remote !== 'object') return null;
    const merged = localNewer ? { ...remote, ...local } : { ...local, ...remote };
    return JSON.stringify(merged);
  }

  return null;
}

// ── Stamping: called on every local write of a collection key ──────────────

/** Fields that are derived, so a change in them alone is not an edit. */
function contentOf(key: string, rec: AnyRec): string {
  const { _u, ...rest } = rec;
  void _u;
  // A recurring ritual's scheduledDate rolls forward with the calendar on
  // every device; only its anchor moving is a real reschedule.
  if (key === 'grimoire_rituals' && rest.recurrenceAnchor) delete rest.scheduledDate;
  return JSON.stringify(rest);
}

export interface StampResult {
  /** The value to store: records carry `_u`. Null when nothing changed. */
  value: string | null;
  /** Ids removed by this write, per tombstone bucket. */
  removed: Record<string, string[]>;
}

/**
 * Work out what a local write really changed, and apply just that.
 *
 *   base  what the app's state was last loaded from or last wrote
 *   next  the state being written now
 *   cur   what is in storage (may hold records a background pull merged in
 *         that the state has not picked up yet)
 *
 * Only the difference between base and next is the user's doing: those
 * records are stamped `_u = now`, and ids that vanished are reported for
 * tombstoning. Everything the user did not touch is taken from storage, so a
 * write from slightly stale state can never undo or delete what a pull just
 * brought in.
 */
export function stampRecords(key: string, baseRaw: string | null, nextRaw: string, curRaw: string | null, nowISO: string): StampResult | null {
  if (!RECORD_ARRAY_KEYS.has(key)) return null;
  const isRec = (r: any) => r && typeof r === 'object' && r.id !== undefined;
  const next = parseArr(nextRaw);
  if (!next || !next.every(isRec)) return null;
  const cur = (parseArr(curRaw) || []).filter(isRec);
  const base = baseRaw == null ? cur : (parseArr(baseRaw) || []).filter(isRec);
  const baseById = new Map<string, AnyRec>(base.map(r => [String(r.id), r]));
  const curById = new Map<string, AnyRec>(cur.map(r => [String(r.id), r]));
  const nextIds = new Set(next.map(r => String(r.id)));

  const out: AnyRec[] = [];
  for (const rec of next) {
    const id = String(rec.id);
    const b = baseById.get(id);
    const { _u: _drop, ...rest } = rec;
    void _drop;
    if (b && contentOf(key, b) === contentOf(key, rec)) {
      // Untouched by the user: storage's copy stands (it may be newer).
      const c = curById.get(id);
      if (!c) continue; // a pull removed it; the state just has not caught up
      if (contentOf(key, c) === contentOf(key, rec) && c.scheduledDate !== rec.scheduledDate) {
        out.push({ ...c, scheduledDate: rec.scheduledDate }); // derived date rolled
      } else {
        out.push(c);
      }
      continue;
    }
    out.push({ ...rest, _u: nowISO });
  }
  // Pulled in since the state was loaded: keep.
  for (const c of cur) {
    const id = String(c.id);
    if (!nextIds.has(id) && !baseById.has(id)) out.push(c);
  }

  const removed: Record<string, string[]> = {};
  const gone = [...baseById.keys()].filter(id => !nextIds.has(id));
  // An emptied collection is far more likely a failed load than a user
  // deleting everything in one write: never tombstone that here.
  // (Clear All Data tombstones explicitly.)
  const looksLikeWipe = next.length === 0 && baseById.size > 1;
  if (gone.length > 0 && !looksLikeWipe) removed[key] = gone;

  const nested = NESTED_LISTS[key];
  if (nested) {
    const goneNested: string[] = [];
    for (const rec of next) {
      const old = baseById.get(String(rec.id));
      if (!old || !Array.isArray(old[nested])) continue;
      const have = new Set((Array.isArray(rec[nested]) ? rec[nested] : []).map((n: AnyRec) => String(n?.id)));
      for (const n of old[nested]) if (n && n.id !== undefined && !have.has(String(n.id))) goneNested.push(String(n.id));
    }
    if (goneNested.length > 0) removed[key + '#' + nested] = goneNested;
  }

  const value = JSON.stringify(out);
  return { value: value === JSON.stringify(cur) ? null : value, removed };
}

/** Every record id in a collection, for an explicit "delete everything". */
export function allRecordIds(raw: string | null): string[] {
  return (parseArr(raw) || []).filter(r => r && typeof r === 'object' && r.id !== undefined).map(r => String(r.id));
}

export function isRecordArrayKey(key: string): boolean {
  return RECORD_ARRAY_KEYS.has(key);
}

/** Drop tombstones older than a year: every device has long since seen them. */
export function pruneTombstones(stones: Tombstones, now: number = Date.now()): Tombstones {
  const cutoff = now - 365 * 86400000;
  const out: Tombstones = {};
  for (const key of Object.keys(stones)) {
    const kept: Record<string, string> = {};
    for (const id of Object.keys(stones[key])) {
      if ((Date.parse(stones[key][id]) || 0) > cutoff) kept[id] = stones[key][id];
    }
    if (Object.keys(kept).length > 0) out[key] = kept;
  }
  return out;
}
