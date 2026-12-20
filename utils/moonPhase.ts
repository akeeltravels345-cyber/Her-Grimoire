// Astronomical moon phase - the single source of truth for every phase,
// illumination and "next full/new moon" shown in the UI.
//
// The math is the standard low-precision solar/lunar position series
// (Meeus, as popularised by the suncalc library): the real phase angle
// between sun and moon, not day-counting from a reference new moon.
// Mean-cycle counting drifts up to +/-14 hours from the true phase, enough
// to show the wrong phase name or shift a full moon to the wrong calendar
// day; this stays within minutes for phase fraction purposes.

const RAD = Math.PI / 180;
export const SYNODIC_DAYS = 29.530588861;

/** Days since J2000.0 (2000-01-01 12:00 UTC). */
function toDays(date: Date): number {
  return date.getTime() / 86400000 - 10957.5;
}

function sunCoords(d: number) {
  const M = RAD * (357.5291 + 0.98560028 * d); // solar mean anomaly
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + RAD * 102.9372 + Math.PI;  // ecliptic longitude
  const e = RAD * 23.4397;                      // obliquity of the ecliptic
  return {
    dec: Math.asin(Math.sin(0) * Math.cos(e) + Math.cos(0) * Math.sin(e) * Math.sin(L)),
    ra: Math.atan2(Math.sin(L) * Math.cos(e) - Math.tan(0) * Math.sin(e), Math.cos(L)),
  };
}

function moonCoords(d: number) {
  const L = RAD * (218.316 + 13.176396 * d); // ecliptic longitude
  const M = RAD * (134.963 + 13.064993 * d); // mean anomaly
  const F = RAD * (93.272 + 13.229350 * d);  // mean distance

  const l = L + RAD * 6.289 * Math.sin(M);   // longitude
  const b = RAD * 5.128 * Math.sin(F);       // latitude
  const dt = 385001 - 20905 * Math.cos(M);   // distance, km

  const e = RAD * 23.4397;
  return {
    ra: Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
    dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)),
    dist: dt,
  };
}

export interface MoonIllumination {
  /** Illuminated fraction 0..1 (0 new, 1 full). */
  fraction: number;
  /** Cycle position 0..1 (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter). */
  phase: number;
  /** True while the moon is waxing (before full). */
  waxing: boolean;
}

export function getMoonIllumination(date: Date = new Date()): MoonIllumination {
  const d = toDays(date);
  const s = sunCoords(d);
  const m = moonCoords(d);

  const sdist = 149598000; // distance from Earth to Sun, km
  const phi = Math.acos(
    Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra)
  );
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(
    Math.cos(s.dec) * Math.sin(s.ra - m.ra),
    Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra)
  );

  const phase = 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / Math.PI;
  return {
    fraction: (1 + Math.cos(inc)) / 2,
    phase,
    waxing: phase < 0.5,
  };
}

/** Moon age in days since the true new moon (0..29.53). */
export function moonAgeDays(date: Date = new Date()): number {
  return getMoonIllumination(date).phase * SYNODIC_DAYS;
}

/** Illumination as a whole percent, matching what an almanac prints. */
export function moonIlluminationPercent(date: Date = new Date()): number {
  return Math.round(getMoonIllumination(date).fraction * 100);
}

export const MOON_PHASE_NAMES = [
  'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent',
] as const;

/**
 * The app's 8-phase index (0 new ... 4 full ... 7 waning crescent).
 * The four principal phases get a window of about +/-1.5 days around the
 * exact instant, mirroring how almanacs label whole days.
 */
export function moonPhaseIndex(date: Date = new Date()): number {
  const age = moonAgeDays(date);
  if (age < 1.85) return 0;
  if (age < 5.54) return 1;
  if (age < 9.23) return 2;
  if (age < 12.92) return 3;
  if (age < 16.61) return 4;
  if (age < 20.30) return 5;
  if (age < 23.99) return 6;
  if (age < 27.68) return 7;
  return 0;
}

export function moonPhaseName(date: Date = new Date()): string {
  return MOON_PHASE_NAMES[moonPhaseIndex(date)];
}

/**
 * Next date the moon reaches the given cycle position (0 new, 0.25 first
 * quarter, 0.5 full, 0.75 last quarter). Hour-step search, so the returned
 * instant is within an hour of the true phase; callers use the calendar day.
 */
export function nextPhaseInstant(target: number, from: Date = new Date()): Date {
  const t = ((target % 1) + 1) % 1;
  let prev = getMoonIllumination(from).phase;
  const stepMs = 3600 * 1000;
  let time = from.getTime();
  for (let i = 0; i < 24 * 31; i++) {
    time += stepMs;
    const cur = getMoonIllumination(new Date(time)).phase;
    // Crossed the target going forward. A big drop is the 1 -> 0 wrap; a tiny
    // decrease is numerical jitter near new moon and is NOT a crossing.
    const wrapped = prev - cur > 0.5;
    const crossed = wrapped
      ? (prev < t || t <= cur)
      : (prev < t && t <= cur);
    if (crossed) {
      // Refine within the hour to minute precision so the instant lands on
      // the correct local calendar date even near midnight.
      let lo = time - stepMs;
      let hi = time;
      for (let j = 0; j < 12; j++) {
        const mid = (lo + hi) / 2;
        const p = getMoonIllumination(new Date(mid)).phase;
        const crossedLo = prev - p > 0.5 ? (prev < t || t <= p) : (prev < t && t <= p);
        if (crossedLo) hi = mid; else lo = mid;
      }
      return new Date(hi);
    }
    prev = cur;
  }
  return new Date(time);
}

/** Next true full moon instant after `from`. */
export function nextFullMoon(from: Date = new Date()): Date {
  return nextPhaseInstant(0.5, from);
}

/** Next true new moon instant after `from`. */
export function nextNewMoon(from: Date = new Date()): Date {
  return nextPhaseInstant(0, from);
}

/**
 * The one way lunar instants become display dates: format the astronomical
 * instant in the device's local timezone. Every screen must use this (or an
 * equivalent local-timezone formatter) so no two screens disagree.
 */
export function formatMoonDate(instant: Date, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return new Intl.DateTimeFormat(undefined, options).format(instant);
}

/** Local-timezone day key "YYYY-M-D" for calendar marking. */
export function localDayKey(instant: Date): string {
  return `${instant.getFullYear()}-${instant.getMonth()}-${instant.getDate()}`;
}

/** Next date for one of the app's 8 phase indexes. */
export function nextPhaseIndexDate(index: number, from: Date = new Date()): Date {
  return nextPhaseInstant((((index % 8) + 8) % 8) / 8, from);
}
