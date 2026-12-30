// One ask per wording.
//
// An "ask" (ManifestationRecord) is the tangible outcome a working ritual is cast
// toward. The same words scheduled more than once — "The invoice clears" on three
// Honey Jar nights — are one ask that gathers every sign, not three. A series or a
// consecutive-day group still owns its ask by id; everything else falls back to
// matching the words of an ask that is still open. Once an ask has come to pass or
// been released it is closed, and the same words later start a fresh one.
import type { ManifestationRecord, ManifestationResult, Ritual } from './mockData';

/** Normalise the words of an ask for matching: case, spacing and trailing punctuation don't matter. */
export function askKey(words?: string | null): string {
  return (words || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!…]+$/, '');
}

export function isOpenAsk(m: ManifestationRecord): boolean {
  return m.status !== 'spilled' && !m.releasedAt;
}

/** The open ask carrying these words, if there is one (the oldest, should several exist). */
export function findOpenAskByWords(words: string | undefined, manifestations: ManifestationRecord[]): ManifestationRecord | undefined {
  const key = askKey(words);
  if (!key) return undefined;
  return manifestations
    .filter(m => isOpenAsk(m) && askKey(m.intention) === key)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];
}

/** The ask a ritual is cast toward: its series/group ask, its own ask, or the open ask with the same words. */
export function findAskForRitual(
  ritual: Pick<Ritual, 'id' | 'seriesId' | 'groupId' | 'tangibleOutcome'> | undefined | null,
  manifestations: ManifestationRecord[],
): ManifestationRecord | undefined {
  if (!ritual) return undefined;
  if (ritual.seriesId) {
    const s = manifestations.find(m => m.id === 'mf_series_' + ritual.seriesId);
    if (s) return s;
  }
  if (ritual.groupId) {
    const g = manifestations.find(m => m.id === 'mf_group_' + ritual.groupId);
    if (g) return g;
  }
  const own = manifestations.find(m => m.ritualId === ritual.id);
  if (own) return own;
  return findOpenAskByWords(ritual.tangibleOutcome, manifestations);
}

function statusFor(results: ManifestationResult[]): ManifestationRecord['status'] {
  return results.some(r => r.type === 'manifested') ? 'spilled' : results.some(r => r.type === 'sign') ? 'stirring' : 'brewing';
}

/**
 * Fold open asks that share the same words into the oldest one, keeping every
 * sign. Closed asks (came to pass / released) are never touched. Returns the
 * same array when there is nothing to merge.
 */
export function mergeDuplicateOpenAsks(manifestations: ManifestationRecord[]): ManifestationRecord[] {
  const groups = new Map<string, ManifestationRecord[]>();
  manifestations.forEach(m => {
    if (!isOpenAsk(m)) return;
    const key = askKey(m.intention);
    if (!key) return;
    groups.set(key, [...(groups.get(key) || []), m]);
  });
  const drop = new Set<string>();
  const replace = new Map<string, ManifestationRecord>();
  groups.forEach(list => {
    if (list.length < 2) return;
    const sorted = [...list].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const keep = sorted[0];
    const seen = new Set<string>();
    const results = sorted
      .flatMap(m => m.results)
      .filter(r => (seen.has(r.id) ? false : (seen.add(r.id), true)))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    replace.set(keep.id, { ...keep, results, status: statusFor(results) });
    sorted.slice(1).forEach(m => drop.add(m.id));
  });
  if (drop.size === 0) return manifestations;
  return manifestations.filter(m => !drop.has(m.id)).map(m => replace.get(m.id) || m);
}

/** Every tangible outcome a ritual carries: the primary ask plus any extras. */
export function ritualAskWords(ritual: Pick<Ritual, 'tangibleOutcome' | 'extraAsks'>): string[] {
  const all = [ritual.tangibleOutcome, ...(ritual.extraAsks || [])];
  const seen = new Set<string>();
  return all.filter(w => {
    const k = askKey(w);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  }) as string[];
}

/**
 * All asks a ritual is cast toward, primary first. Resolves each wording by
 * words (so extras are found individually), then falls back to the ritual's
 * series/group/own ask for anything words-matching missed — which also keeps
 * a spilled ask visible on the ritual page after it came to pass.
 */
export function findAsksForRitual(ritual: Ritual, manifestations: ManifestationRecord[]): ManifestationRecord[] {
  const out: ManifestationRecord[] = [];
  for (const words of ritualAskWords(ritual)) {
    const m = findOpenAskByWords(words, manifestations);
    if (m && !out.some(x => x.id === m.id)) out.push(m);
  }
  const fallback = findAskForRitual(ritual, manifestations);
  if (fallback && !out.some(x => x.id === fallback.id)) out.push(fallback);
  return out;
}
