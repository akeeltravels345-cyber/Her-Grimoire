/**
 * Per-key merging for practice sync.
 *
 * Whole-blob last-write-wins loses data the moment two devices both change a
 * list key: the later push replaces the earlier one wholesale. For the keys
 * that are collections, this module merges the local and remote blobs record
 * by record instead, so a ritual completed on the phone and an edit made on
 * the web both survive.
 *
 * Records are unioned by id. A record present on only one side is KEPT:
 * blob timestamps say when a device last wrote, not when it last pulled, so
 * "the other side should have known about it" cannot be inferred, and
 * resurrecting a deletion is recoverable where dropping a new record is not.
 * Ritual deletions still propagate through explicit tombstones: the synced
 * trash (grimoire_deleted_rituals) names every deleted ritual id.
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
    merged.timesPerformed = Math.max(base.timesPerformed || 0, other.timesPerformed || 0);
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
    if ((MANIF_RANK[other.status] ?? 0) > (MANIF_RANK[base.status] ?? 0)) {
      merged.status = other.status;
      if (other.cameToPassAt && !merged.cameToPassAt) merged.cameToPassAt = other.cameToPassAt;
    }
    if (other.releasedAt && !merged.releasedAt) merged.releasedAt = other.releasedAt;
    return merged;
  }
  return base;
}

function mergeRecordArrays(
  key: string,
  newer: AnyRec[], newerTime: number,
  older: AnyRec[], olderTime: number,
  tombstones?: Set<string>,
): AnyRec[] {
  const olderById = new Map(older.map(r => [String(r.id), r]));
  const out: AnyRec[] = [];
  const seen = new Set<string>();
  for (const rec of newer) {
    const id = String(rec.id);
    seen.add(id);
    const counterpart = olderById.get(id);
    out.push(counterpart ? mergeRecord(key, rec, counterpart) : rec);
  }
  for (const rec of older) {
    const id = String(rec.id);
    if (!seen.has(id)) out.push(rec);
  }
  void olderTime; void newerTime;
  // An explicit tombstone (the ritual sits in someone's trash) wins outright;
  // restoring from trash removes the tombstone and the record comes back.
  return tombstones ? out.filter(r => !tombstones.has(String(r.id))) : out;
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

/** Ritual ids explicitly deleted, read from both sides' trash. */
export function tombstoneIds(localTrashRaw: string | null, remoteTrashRaw: string | null): Set<string> {
  const ids = new Set<string>();
  for (const raw of [localTrashRaw, remoteTrashRaw]) {
    for (const bundle of parseArr(raw) || []) {
      for (const r of bundle.rituals || []) ids.add(String(r.id));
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
  tombstones?: Set<string>,
): string | null {
  const localTime = localTimeISO ? Date.parse(localTimeISO) : 0;
  const remoteTime = remoteTimeISO ? Date.parse(remoteTimeISO) : 0;
  const localNewer = localTime >= remoteTime;

  if (RECORD_ARRAY_KEYS.has(key)) {
    const local = parseArr(localRaw);
    const remote = parseArr(remoteRaw);
    if (!local || !remote) return null;
    const stones = key === 'grimoire_rituals' ? tombstones : undefined;
    const merged = localNewer
      ? mergeRecordArrays(key, local, localTime, remote, remoteTime, stones)
      : mergeRecordArrays(key, remote, remoteTime, local, localTime, stones);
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
