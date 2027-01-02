/**
 * Rule-based recurrence for scheduled rituals.
 *
 * One Ritual record per recurring practice. The pattern lives on the record
 * (schedule + recurrenceAnchor + recurrenceEndDate) and occurrences are
 * computed on demand instead of materialised as clone records.
 *
 *   - recurrenceAnchor: ISO datetime the pattern counts from. Rescheduling a
 *     recurring ritual moves the anchor, shifting the whole future pattern.
 *   - completedDates / skippedDates: local day keys (YYYY-MM-DD) of
 *     occurrences that were performed or deliberately let pass.
 *   - scheduledDate stays on the record as the DERIVED "current due"
 *     occurrence so every existing reader keeps working. deriveDueDate
 *     recomputes it; normalizeRecurring applies it.
 *
 * A missed occurrence lapses quietly once the next one arrives: the record's
 * scheduledDate is never more than one interval in the past.
 */

import { JournalEntry, ManifestationRecord, Ritual } from './mockData';

export const RECURRING_SCHEDULES = ['daily', 'weekly', 'monthly', 'moon_phase'] as const;
const LUNAR_CYCLE = 29.53058867;
const MAX_OCCURRENCES = 800; // hard stop for any expansion loop
const HISTORY_CAP = 750;     // completedDates/skippedDates kept per ritual

export function isRecurring(r: Pick<Ritual, 'schedule' | 'groupId'>): boolean {
  return !r.groupId && RECURRING_SCHEDULES.includes(r.schedule as any);
}

/** Local day key, YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dayKeyOfISO(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? undefined : dayKey(d);
}

/** Midnight of a local day. */
function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function anchorOf(r: Ritual): Date | null {
  const iso = r.recurrenceAnchor || r.scheduledDate || r.createdAt;
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

function endDayOf(r: Ritual): Date | null {
  if (!r.recurrenceEndDate) return null;
  const d = new Date(r.recurrenceEndDate);
  return isNaN(d.getTime()) ? null : startOfDay(d);
}

/** The nth occurrence (n >= 0) of the pattern, at local midnight. */
function occurrenceAt(schedule: Ritual['schedule'], anchor: Date, n: number): Date {
  const base = startOfDay(anchor);
  if (schedule === 'daily') {
    const d = new Date(base); d.setDate(d.getDate() + n); return d;
  }
  if (schedule === 'weekly') {
    const d = new Date(base); d.setDate(d.getDate() + n * 7); return d;
  }
  if (schedule === 'moon_phase') {
    const d = new Date(base); d.setDate(d.getDate() + Math.round(n * LUNAR_CYCLE)); return d;
  }
  // monthly: same day-of-month as the anchor, clamped to the month's length
  const dom = anchor.getDate();
  const y = anchor.getFullYear();
  const m = anchor.getMonth() + n;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(dom, daysInMonth));
}

/** Smallest n whose occurrence is >= the given day (approximate, then corrected). */
function firstIndexOnOrAfter(schedule: Ritual['schedule'], anchor: Date, day: Date): number {
  const base = startOfDay(anchor).getTime();
  const target = startOfDay(day).getTime();
  if (target <= base) return 0;
  const days = (target - base) / 86400000;
  let n: number;
  if (schedule === 'daily') n = Math.floor(days);
  else if (schedule === 'weekly') n = Math.floor(days / 7);
  else if (schedule === 'moon_phase') n = Math.floor(days / LUNAR_CYCLE);
  else {
    const months = (day.getFullYear() - anchor.getFullYear()) * 12 + (day.getMonth() - anchor.getMonth());
    n = Math.max(0, months - 1);
  }
  n = Math.max(0, n - 1);
  while (occurrenceAt(schedule, anchor, n).getTime() < target && n < MAX_OCCURRENCES) n++;
  return n;
}

/** Occurrence days of a recurring ritual inside [start, end], as local-midnight Dates. */
export function occurrencesBetween(r: Ritual, start: Date, end: Date): Date[] {
  if (!isRecurring(r)) return [];
  const anchor = anchorOf(r);
  if (!anchor) return [];
  const endDay = endDayOf(r);
  const rangeEnd = startOfDay(end).getTime();
  const out: Date[] = [];
  let n = firstIndexOnOrAfter(r.schedule, anchor, start);
  for (let i = 0; i < MAX_OCCURRENCES; i++, n++) {
    const occ = occurrenceAt(r.schedule, anchor, n);
    if (occ.getTime() > rangeEnd) break;
    if (endDay && occ.getTime() >= endDay.getTime()) break;
    out.push(occ);
  }
  return out;
}

/**
 * Days to draw on a calendar for a recurring ritual: the pattern's occurrences
 * plus any day it was actually performed. Rescheduling moves the anchor, and
 * the pattern yields nothing before its anchor, so without this a reschedule
 * would erase the ritual's done history from every calendar and count.
 */
export function calendarDaysBetween(r: Ritual, start: Date, end: Date): Date[] {
  const occ = occurrencesBetween(r, start, end);
  if (!isRecurring(r) || !r.completedDates || r.completedDates.length === 0) return occ;
  const s = dayKey(startOfDay(start));
  const e = dayKey(startOfDay(end));
  const have = new Set(occ.map(dayKey));
  const extra: Date[] = [];
  r.completedDates.forEach(k => {
    if (k < s || k > e || have.has(k)) return;
    const [y, m, d] = k.split('-').map(Number);
    if (!y || !m || !d) return;
    extra.push(new Date(y, m - 1, d));
  });
  if (extra.length === 0) return occ;
  return [...occ, ...extra].sort((a, b) => a.getTime() - b.getTime());
}

export function occursOnDay(r: Ritual, day: Date): boolean {
  const occ = occurrencesBetween(r, day, day);
  return occ.length > 0;
}

export function isOccurrenceDone(r: Ritual, day: Date | string): boolean {
  const key = typeof day === 'string' ? day : dayKey(day);
  return !!r.completedDates && r.completedDates.includes(key);
}

export function isOccurrenceSkipped(r: Ritual, day: Date | string): boolean {
  const key = typeof day === 'string' ? day : dayKey(day);
  return !!r.skippedDates && r.skippedDates.includes(key);
}

/** Latest occurrence on or before today (null when the pattern has not started or has ended). */
function latestOnOrBefore(r: Ritual, today: Date): Date | null {
  const anchor = anchorOf(r);
  if (!anchor) return null;
  const endDay = endDayOf(r);
  const t = startOfDay(today).getTime();
  let n = firstIndexOnOrAfter(r.schedule, anchor, today);
  let occ = occurrenceAt(r.schedule, anchor, n);
  if (occ.getTime() > t || (endDay && occ.getTime() >= endDay.getTime())) {
    if (n === 0) return null;
    occ = occurrenceAt(r.schedule, anchor, n - 1);
    if (endDay && occ.getTime() >= endDay.getTime()) return null;
  }
  return occ;
}

/** Smallest occurrence strictly after today (null when the schedule has ended). */
export function nextOccurrenceAfter(r: Ritual, today: Date): Date | null {
  const anchor = anchorOf(r);
  if (!anchor) return null;
  const endDay = endDayOf(r);
  const t = startOfDay(today).getTime();
  let n = firstIndexOnOrAfter(r.schedule, anchor, today);
  for (let i = 0; i < MAX_OCCURRENCES; i++, n++) {
    const occ = occurrenceAt(r.schedule, anchor, n);
    if (endDay && occ.getTime() >= endDay.getTime()) return null;
    if (occ.getTime() > t) return occ;
  }
  return null;
}

/**
 * The occurrence a recurring ritual is currently due on: the latest one on or
 * before today while it is neither done nor skipped (a gentle "still open"),
 * otherwise the next upcoming one. Never more than one interval in the past,
 * so old misses lapse quietly instead of stacking up.
 */
export function deriveDueDate(r: Ritual, today: Date = new Date()): Date | null {
  if (!isRecurring(r)) return null;
  const cur = latestOnOrBefore(r, today);
  if (cur && !isOccurrenceDone(r, cur) && !isOccurrenceSkipped(r, cur)) return cur;
  return nextOccurrenceAfter(r, today);
}

/** Combine an occurrence day with the anchor's time of day, as an ISO string. */
function dueISO(r: Ritual, day: Date): string {
  const anchor = anchorOf(r);
  const d = new Date(day);
  if (anchor) d.setHours(anchor.getHours(), anchor.getMinutes(), 0, 0);
  else d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

function addHistory(list: string[] | undefined, key: string): string[] {
  const set = new Set(list || []);
  set.add(key);
  return Array.from(set).sort().slice(-HISTORY_CAP);
}

/** Recompute the derived fields of a recurring ritual. Returns the same object when nothing changes. */
export function normalizeRecurring(r: Ritual, today: Date = new Date()): Ritual {
  if (!isRecurring(r)) return r;
  const due = deriveDueDate(r, today);
  const newSched = due ? dueISO(r, due) : undefined;
  const anchor = r.recurrenceAnchor || r.scheduledDate || r.createdAt;
  const newStatus: Ritual['status'] = 'scheduled';
  if (r.scheduledDate === newSched && r.status === newStatus && r.recurrenceAnchor === anchor) return r;
  return { ...r, scheduledDate: newSched, status: newStatus, recurrenceAnchor: anchor };
}

/** Record a performance of the occurrence the given date falls on, then roll forward. */
export function completeOccurrence(r: Ritual, performedISO: string, today: Date = new Date()): Ritual {
  let key = dayKeyOfISO(performedISO) || dayKey(today);
  // Performing a ritual that slipped past its night settles THAT night. If the
  // day it was logged on is not itself an open occurrence, the performance is
  // credited to the occurrence currently due, so it stops showing as missed.
  const due = deriveDueDate(r, today);
  if (due) {
    const dueKey = dayKey(due);
    const performedDay = new Date(performedISO);
    const onPattern = !isNaN(performedDay.getTime()) && occursOnDay(r, performedDay) && !isOccurrenceDone(r, key);
    if (!onPattern) key = dueKey;
  }
  return normalizeRecurring({ ...r, completedDates: addHistory(r.completedDates, key) }, today);
}

/** Let the currently due occurrence pass without shame, then roll forward. */
export function skipOccurrence(r: Ritual, today: Date = new Date()): Ritual {
  const due = deriveDueDate(r, today);
  if (!due || due.getTime() > startOfDay(today).getTime()) return r;
  return normalizeRecurring({ ...r, skippedDates: addHistory(r.skippedDates, dayKey(due)) }, today);
}

/** Move the pattern: the new date becomes the anchor and the next due occurrence. */
export function reanchorRecurring(r: Ritual, newDateISO: string, today: Date = new Date()): Ritual {
  // A schedule that was stopped and is then given a new night starts again:
  // keeping the old end date would reject every occurrence and leave the
  // ritual with no date at all.
  let endDate = r.recurrenceEndDate;
  if (endDate) {
    const end = new Date(endDate);
    const next = new Date(newDateISO);
    if (isNaN(end.getTime()) || isNaN(next.getTime()) || startOfDay(next).getTime() >= startOfDay(end).getTime()) endDate = undefined;
  }
  return normalizeRecurring({ ...r, recurrenceAnchor: newDateISO, scheduledDate: newDateISO, recurrenceEndDate: endDate }, today);
}

// ─── Migration: collapse materialised clone series into single rule records ───

const normName = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

function mergeJournals(lists: JournalEntry[][]): JournalEntry[] {
  const seen = new Set<string>();
  const all: JournalEntry[] = [];
  lists.forEach(list => (list || []).forEach(j => {
    if (seen.has(j.id)) return;
    seen.add(j.id);
    all.push(j);
  }));
  return all.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

function mergeInstances(instances: Ritual[], today: Date): Ritual {
  const dated = instances.filter(i => i.scheduledDate);
  const sortByDate = [...dated].sort((a, b) => new Date(a.scheduledDate!).getTime() - new Date(b.scheduledDate!).getTime());
  const keeper = instances.find(i => !/_p\d+$/.test(i.id)) || sortByDate[0] || instances[0];
  const anchorISO = sortByDate[0]?.scheduledDate || keeper.recurrenceAnchor || keeper.scheduledDate || keeper.createdAt;

  const completedDates = new Set<string>(keeper.completedDates || []);
  const skippedDates = new Set<string>(keeper.skippedDates || []);
  let timesPerformed = 0;
  let lastPerformed: string | undefined;
  instances.forEach(i => {
    timesPerformed += i.timesPerformed || 0;
    if (i.lastPerformed && (!lastPerformed || new Date(i.lastPerformed) > new Date(lastPerformed))) lastPerformed = i.lastPerformed;
    (i.completedDates || []).forEach(k => completedDates.add(k));
    (i.skippedDates || []).forEach(k => skippedDates.add(k));
    if (i.status === 'completed') {
      const k = dayKeyOfISO(i.lastPerformed || i.scheduledDate);
      if (k) completedDates.add(k);
    }
    if ((i.status as any) === 'dismissed') {
      const k = dayKeyOfISO(i.scheduledDate);
      if (k) skippedDates.add(k);
    }
    (i.journal || []).forEach(j => {
      const k = dayKeyOfISO(j.date);
      if (k) completedDates.add(k);
    });
  });

  const merged: Ritual = {
    ...keeper,
    journal: mergeJournals(instances.map(i => i.journal || [])),
    timesPerformed,
    lastPerformed,
    recurrenceAnchor: anchorISO,
    completedDates: Array.from(completedDates).sort().slice(-HISTORY_CAP),
    skippedDates: Array.from(skippedDates).sort().slice(-HISTORY_CAP),
    status: 'scheduled',
  };
  return normalizeRecurring(merged, today);
}

export interface CollapseResult {
  rituals: Ritual[];
  manifestations: ManifestationRecord[];
  changed: boolean;
}

/**
 * Collapse clone-propagated series into one record per series, then fold
 * duplicate recurring series (same name + same schedule) into one. Remaps
 * manifestation ritualIds so no ask is orphaned. Idempotent and cheap when
 * there is nothing to collapse.
 */
export function collapseSeriesInstances(
  rituals: Ritual[],
  manifestations: ManifestationRecord[],
  today: Date = new Date(),
): CollapseResult {
  const bySeries = new Map<string, Ritual[]>();
  const looseRecurring: Ritual[] = [];
  const rest: Ritual[] = [];
  rituals.forEach(r => {
    if (isRecurring(r)) {
      if (r.seriesId) {
        if (!bySeries.has(r.seriesId)) bySeries.set(r.seriesId, []);
        bySeries.get(r.seriesId)!.push(r);
      } else {
        // Recurring records created without a seriesId (older quick-add
        // paths) still need normalizing and duplicate folding.
        looseRecurring.push(r);
      }
    } else {
      rest.push(r);
    }
  });

  let changed = false;
  const idRemap = new Map<string, string>();
  const keepers: Ritual[] = [];
  looseRecurring.forEach(r => {
    const normalized = normalizeRecurring(r, today);
    if (normalized !== r) changed = true;
    keepers.push(normalized);
  });

  bySeries.forEach(instances => {
    if (instances.length === 1) {
      const only = instances[0];
      const normalized = normalizeRecurring(only, today);
      if (normalized !== only) changed = true;
      keepers.push(normalized);
      return;
    }
    changed = true;
    const merged = mergeInstances(instances, today);
    instances.forEach(i => { if (i.id !== merged.id) idRemap.set(i.id, merged.id); });
    keepers.push(merged);
  });

  // Fold duplicate recurring series: identical name + schedule + same slot in
  // the pattern means the same practice was accidentally created twice (e.g.
  // a sync race). Same name on a DIFFERENT weekday/day-of-month is kept: that
  // is an intentional second cadence, not a duplicate.
  const slotOf = (k: Ritual): string => {
    const a = new Date(k.recurrenceAnchor || k.scheduledDate || k.createdAt);
    if (isNaN(a.getTime())) return 'x';
    if (k.schedule === 'weekly') return 'w' + a.getDay();
    if (k.schedule === 'monthly') return 'm' + a.getDate();
    if (k.schedule === 'moon_phase') return 'p' + dayKey(a);
    return 'd'; // daily: any two daily patterns coincide
  };
  const byIdentity = new Map<string, Ritual[]>();
  keepers.forEach(k => {
    const idKey = `${normName(k.name)}|${k.schedule}|${slotOf(k)}`;
    if (!byIdentity.has(idKey)) byIdentity.set(idKey, []);
    byIdentity.get(idKey)!.push(k);
  });
  const finalKeepers: Ritual[] = [];
  const seriesRemap = new Map<string, Ritual>(); // loser seriesId -> winner record
  byIdentity.forEach(group => {
    if (group.length === 1) { finalKeepers.push(group[0]); return; }
    changed = true;
    let winner = mergeInstances(group, today);
    // The winner carries a seriesId so the shared ask keeps its home.
    if (!winner.seriesId) {
      const withSeries = group.find(g => g.seriesId);
      if (withSeries) winner = { ...winner, seriesId: withSeries.seriesId };
    }
    group.forEach(g => {
      if (g.id !== winner.id) idRemap.set(g.id, winner.id);
      if (g.seriesId && g.seriesId !== winner.seriesId) seriesRemap.set(g.seriesId, winner);
    });
    finalKeepers.push(winner);
  });

  if (!changed) return { rituals, manifestations, changed: false };

  const outRituals = [...finalKeepers, ...rest];
  let outManifs = manifestations.map(m => {
    let next = m;
    let rid = next.ritualId;
    // Follow the remap chain (instance -> series keeper -> duplicate winner).
    for (let hops = 0; hops < 4 && idRemap.has(rid); hops++) rid = idRemap.get(rid)!;
    if (rid !== next.ritualId) next = { ...next, ritualId: rid };
    // A merged-away series hands its shared ask to the winner's id.
    if (next.id.startsWith('mf_series_')) {
      const losersSid = next.id.slice('mf_series_'.length);
      const winner = seriesRemap.get(losersSid);
      if (winner) {
        next = {
          ...next,
          id: winner.seriesId ? 'mf_series_' + winner.seriesId : 'mf_' + winner.id,
          ritualId: winner.id,
        };
      }
    }
    return next;
  });
  // The remap can land two asks on one id: fold them, keeping every sign.
  const byId = new Map<string, ManifestationRecord>();
  outManifs.forEach(m => {
    const existing = byId.get(m.id);
    if (!existing) { byId.set(m.id, m); return; }
    const rank = (s: ManifestationRecord['status']) => (s === 'spilled' ? 2 : s === 'stirring' ? 1 : 0);
    byId.set(m.id, {
      ...existing,
      results: [...existing.results, ...m.results],
      status: rank(m.status) > rank(existing.status) ? m.status : existing.status,
    });
  });
  outManifs = Array.from(byId.values());
  return { rituals: outRituals, manifestations: outManifs, changed: true };
}


/**
 * The one definition of "when is this next worked" for a set of scheduled
 * records (all the practice instances of one spell, say): the earliest open
 * night on or after today, else the most recent open night that slipped past.
 * Every screen uses this so they can never disagree after a reschedule.
 */
export function nextOpenDate(list: Pick<Ritual, 'scheduledDate' | 'status'>[], today: Date = new Date()): string | undefined {
  const t0 = startOfDay(today).getTime();
  let upcoming: string | undefined;
  let past: string | undefined;
  list.forEach(r => {
    if (!r.scheduledDate || r.status === 'completed' || (r.status as string) === 'dismissed') return;
    const t = new Date(r.scheduledDate).getTime();
    if (isNaN(t)) return;
    if (t >= t0) { if (!upcoming || t < new Date(upcoming).getTime()) upcoming = r.scheduledDate; }
    else if (!past || t > new Date(past).getTime()) past = r.scheduledDate;
  });
  return upcoming || past;
}
