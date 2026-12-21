// Lunar cycle engine — the clock the app runs on.
// Chapters, plans, reviews and streaks key off lunations (new moon → new moon),
// never calendar months. Calendar dates remain visible everywhere in the UI.
//
// Mean-phase math: epoch new moon 2000-01-06 18:14 UTC + synodic month.
// Accurate to within hours of the true phase, which is enough because every
// ceremony gates on the day, not the minute.

import { nextFullMoon, nextNewMoon } from '../utils/moonPhase';

const SYNODIC_DAYS = 29.530588861;
const SYNODIC_MS = SYNODIC_DAYS * 24 * 60 * 60 * 1000;
const EPOCH_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14, 0); // known new moon

export interface CycleWindow {
  id: string;          // ISO date (YYYY-MM-DD) of this cycle's new moon — the cycle key
  newMoonAt: Date;
  fullMoonAt: Date;    // newMoonAt + half a synodic month
  nextNewMoonAt: Date;
}

export type CycleHalf = 'waxing' | 'waning';

export interface CyclePosition {
  window: CycleWindow;
  dayOfCycle: number;      // 0-based day since the new moon
  half: CycleHalf;
  nightsToFull: number;    // 0 on the full moon itself; negative never returned
  nightsToNewMoon: number;
  isNewMoonDay: boolean;
  isFullMoonDay: boolean;
  isDarkMoonWindow: boolean; // final 2 nights of the cycle — recalibration window
  label: string;             // "Waxing gibbous · 4 nights to full"
}

function lunationIndex(date: Date): number {
  return Math.floor((date.getTime() - EPOCH_NEW_MOON) / SYNODIC_MS);
}

function newMoonForLunation(n: number): Date {
  return new Date(EPOCH_NEW_MOON + n * SYNODIC_MS);
}

export function toCycleId(newMoonAt: Date): string {
  return newMoonAt.toISOString().slice(0, 10);
}

/** The cycle containing `date` (defaults to now). */
export function getCycleWindow(date: Date = new Date()): CycleWindow {
  const n = lunationIndex(date);
  const newMoonAt = newMoonForLunation(n);
  const nextNewMoonAt = newMoonForLunation(n + 1);
  const fullMoonAt = new Date(newMoonAt.getTime() + SYNODIC_MS / 2);
  return { id: toCycleId(newMoonAt), newMoonAt, fullMoonAt, nextNewMoonAt };
}

export function getPreviousCycleWindow(date: Date = new Date()): CycleWindow {
  const current = getCycleWindow(date);
  return getCycleWindow(new Date(current.newMoonAt.getTime() - SYNODIC_MS / 2));
}

function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const WAXING_LABELS = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous'];
const WANING_LABELS = ['Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];

/** Where we are inside the current lunation, for the Altar strip and ceremony gating. */
export function getCyclePosition(date: Date = new Date()): CyclePosition {
  const window = getCycleWindow(date);
  const dayOfCycle = Math.max(0, daysBetween(window.newMoonAt, date));
  const half: CycleHalf = date.getTime() < window.fullMoonAt.getTime() ? 'waxing' : 'waning';
  const nightsToFull = Math.max(0, Math.ceil((window.fullMoonAt.getTime() - date.getTime()) / (24 * 60 * 60 * 1000)));
  const nightsToNewMoon = Math.max(0, Math.ceil((window.nextNewMoonAt.getTime() - date.getTime()) / (24 * 60 * 60 * 1000)));
  const isNewMoonDay = sameLocalDay(date, window.newMoonAt);
  const isFullMoonDay = sameLocalDay(date, window.fullMoonAt);
  const isDarkMoonWindow = !isNewMoonDay && nightsToNewMoon <= 2;

  let label: string;
  if (isFullMoonDay) {
    label = 'Full moon';
  } else if (isNewMoonDay) {
    label = 'New moon';
  } else if (half === 'waxing') {
    const idx = Math.min(3, Math.floor((dayOfCycle / (SYNODIC_DAYS / 2)) * 4));
    label = `${WAXING_LABELS[idx]} · ${nightsToFull} night${nightsToFull === 1 ? '' : 's'} to full`;
  } else {
    const sinceFull = daysBetween(window.fullMoonAt, date);
    const idx = Math.min(3, Math.floor((sinceFull / (SYNODIC_DAYS / 2)) * 4));
    label = `${WANING_LABELS[idx]} · ${nightsToNewMoon} night${nightsToNewMoon === 1 ? '' : 's'} to the new moon`;
  }

  return { window, dayOfCycle, half, nightsToFull, nightsToNewMoon, isNewMoonDay, isFullMoonDay, isDarkMoonWindow, label };
}

// ── Traditional full moon names (northern), used in ceremony copy ──
const MOON_NAMES = [
  'Wolf Moon', 'Snow Moon', 'Worm Moon', 'Pink Moon', 'Flower Moon', 'Strawberry Moon',
  'Thunder Moon', 'Sturgeon Moon', 'Harvest Moon', "Hunter's Moon", 'Beaver Moon', 'Cold Moon',
];

/** Name of a cycle, taken from the month its full moon falls in. */
export function getMoonName(window: CycleWindow): string {
  return MOON_NAMES[window.fullMoonAt.getMonth()];
}

/** Whole lunations between two dates — "came to pass N moons from the ask". */
export function moonsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / SYNODIC_MS));
}

// ── Seasons: solstices + equinoxes (day precision; the gate attaches to the
//    first recalibration on or after the date, so hours don't matter) ──
export interface SeasonGate {
  date: string;   // YYYY-MM-DD
  name: string;   // "Summer solstice"
}

const SEASON_TABLE: SeasonGate[] = [
  { date: '2025-03-20', name: 'Spring equinox' },
  { date: '2025-06-21', name: 'Summer solstice' },
  { date: '2025-09-22', name: 'Autumn equinox' },
  { date: '2025-12-21', name: 'Winter solstice' },
  { date: '2026-03-20', name: 'Spring equinox' },
  { date: '2026-06-21', name: 'Summer solstice' },
  { date: '2026-09-23', name: 'Autumn equinox' },
  { date: '2026-12-21', name: 'Winter solstice' },
  { date: '2027-03-20', name: 'Spring equinox' },
  { date: '2027-06-21', name: 'Summer solstice' },
  { date: '2027-09-23', name: 'Autumn equinox' },
  { date: '2027-12-22', name: 'Winter solstice' },
  { date: '2028-03-20', name: 'Spring equinox' },
  { date: '2028-06-20', name: 'Summer solstice' },
  { date: '2028-09-22', name: 'Autumn equinox' },
  { date: '2028-12-21', name: 'Winter solstice' },
  { date: '2029-03-20', name: 'Spring equinox' },
  { date: '2029-06-21', name: 'Summer solstice' },
  { date: '2029-09-22', name: 'Autumn equinox' },
  { date: '2029-12-21', name: 'Winter solstice' },
  { date: '2030-03-20', name: 'Spring equinox' },
  { date: '2030-06-21', name: 'Summer solstice' },
  { date: '2030-09-22', name: 'Autumn equinox' },
  { date: '2030-12-21', name: 'Winter solstice' },
];

/** The next solstice or equinox on or after the local calendar day of `after`
 *  (so the turning stays listed through the day it happens). */
export function getNextSeasonGate(after: Date): SeasonGate | undefined {
  const p = (n: number) => String(n).padStart(2, '0');
  const from = `${after.getFullYear()}-${p(after.getMonth() + 1)}-${p(after.getDate())}`;
  return SEASON_TABLE.find(g => g.date >= from);
}

/**
 * The upcoming astro days worth marking: the next new moon, full moon and
 * solstice/equinox, sorted by date. Pure V1 display data (no cycle engine).
 */
export interface AstroDay {
  date: Date;
  glyph: string;
  name: string;
  energy: string;
}

export function getUpcomingAstroDays(now: Date = new Date()): AstroDay[] {
  // Display dates come from the true astronomical instants (utils/moonPhase),
  // never the mean-cycle window above: the mean instant can fall on a
  // different local calendar day than the real event.
  const fullAt = nextFullMoon(now);
  const newAt = nextNewMoon(now);
  const days: AstroDay[] = [];
  days.push({ date: fullAt, glyph: '\u{1F315}', name: `Full Moon · ${MOON_NAMES[fullAt.getMonth()]}`, energy: 'Power, clarity, culmination' });
  days.push({ date: newAt, glyph: '\u{1F311}', name: 'New Moon', energy: 'New beginnings, set intentions' });
  const gate = getNextSeasonGate(now);
  if (gate) {
    const [y, m, d] = gate.date.split('-').map(Number);
    days.push({ date: new Date(y, m - 1, d), glyph: '☀️', name: gate.name, energy: 'The wheel turns: a day of power' });
  }
  return days.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 3);
}

/**
 * Astro days falling inside one calendar month, keyed "YYYY-M-D" (local),
 * for marking the schedule calendar. Covers new moons, full moons and
 * solstices/equinoxes.
 */
export function getAstroDaysForMonth(year: number, month: number): Map<string, AstroDay> {
  const map = new Map<string, AstroDay>();
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);
  const put = (d: Date, glyph: string, name: string, energy: string) => {
    if (d >= monthStart && d <= monthEnd) {
      map.set(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, { date: d, glyph, name, energy });
    }
  };
  // Walk the true astronomical new/full instants touching the month; each
  // event marks exactly one local calendar day.
  let cursor = new Date(monthStart.getTime() - 2 * 24 * 60 * 60 * 1000);
  for (let i = 0; i < 4 && cursor <= monthEnd; i++) {
    const newAt = nextNewMoon(cursor);
    const fullAt = nextFullMoon(cursor);
    put(newAt, '\u{1F311}', 'New Moon', 'New beginnings, set intentions');
    put(fullAt, '\u{1F315}', `Full Moon · ${MOON_NAMES[fullAt.getMonth()]}`, 'Power, clarity, culmination');
    cursor = new Date(Math.max(newAt.getTime(), fullAt.getTime()) + 24 * 60 * 60 * 1000);
  }
  SEASON_TABLE.forEach(g => {
    const [y, m, d] = g.date.split('-').map(Number);
    if (y === year && m - 1 === month) {
      put(new Date(y, m - 1, d), '☀️', g.name, 'The wheel turns: a day of power');
    }
  });
  return map;
}

/**
 * The season gate that a recalibration must carry, if any: the most recent
 * solstice/equinox that fell after the previous cycle's close and on or before
 * this recalibration. Returns undefined when no gate falls in the window.
 */
export function getSeasonGateInWindow(fromExclusive: Date, toInclusive: Date): SeasonGate | undefined {
  const from = fromExclusive.toISOString().slice(0, 10);
  const to = toInclusive.toISOString().slice(0, 10);
  const hits = SEASON_TABLE.filter(g => g.date > from && g.date <= to);
  return hits.length > 0 ? hits[hits.length - 1] : undefined;
}
