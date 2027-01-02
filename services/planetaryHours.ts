// Planetary Hours Calculator — Chaldean System
//
// Hours run from true sunrise to sunset (12 day hours) and sunset to the next
// sunrise (12 night hours), so an hour is rarely sixty minutes. Sunrise and
// sunset come from the NOAA solar calculation for the best location we have:
//   1. exact coordinates, if she chose to share them (web only for now)
//   2. the principal city of the device's time zone (no permission needed)
//   3. a flat 6am / 6pm day, only if neither is known or the sun never sets
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHALDEAN_ORDER, DAY_RULERS, PLANETS, PlanetData } from '../constants/planetaryData';
import { TZ_COORDS } from '../constants/tzCoords';

export interface PlanetaryHourInfo {
  hourNumber: number;
  planetKey: string;
  planet: PlanetData;
  startTime: Date;
  endTime: Date;
  type: 'day' | 'night';
  isCurrent: boolean;
}

export type SunSource = 'exact' | 'timezone' | 'fixed';
export interface SunInfo { sunrise: Date; sunset: Date; source: SunSource; }

const LOCATION_KEY = 'grimoire_location';
const RAD = Math.PI / 180;

let exact: { lat: number; lon: number } | null = null;

// Load a previously shared location. Until it resolves the time zone city is used.
if (typeof window !== 'undefined') {
  AsyncStorage.getItem(LOCATION_KEY)
    .then(raw => {
      if (!raw) return;
      const v = JSON.parse(raw);
      if (typeof v?.lat === 'number' && typeof v?.lon === 'number') exact = { lat: v.lat, lon: v.lon };
    })
    .catch(() => {});
}

/** Remember exact coordinates for sunrise and sunset. Stored on this device only. */
export async function setExactLocation(lat: number, lon: number): Promise<void> {
  exact = { lat, lon };
  try { await AsyncStorage.setItem(LOCATION_KEY, JSON.stringify({ lat, lon })); } catch {}
}

export function hasExactLocation(): boolean {
  return exact !== null;
}

function currentLocation(): { lat: number; lon: number; source: SunSource } | null {
  if (exact) return { ...exact, source: 'exact' };
  const tz = TZ_COORDS[getUserTimezone()];
  return tz ? { lat: tz[0], lon: tz[1], source: 'timezone' } : null;
}

/** NOAA sunrise and sunset for a local calendar day. Null in polar day or night. */
function solarTimes(year: number, month: number, day: number, lat: number, lon: number): { sunrise: Date; sunset: Date } | null {
  const noonUTC = Date.UTC(year, month, day, 12) - (lon / 15) * 3600000;
  const JD = noonUTC / 86400000 + 2440587.5;
  const T = (JD - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * RAD) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * RAD) * 0.000289;
  const omega = (125.04 - 1934.136 * T) * RAD;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega);
  const eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD));
  let y = Math.tan((eps * RAD) / 2); y *= y;
  const eqTime = (4 / RAD) * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD)
    + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - 0.5 * y * y * Math.sin(4 * L0 * RAD)
    - 1.25 * e * e * Math.sin(2 * M * RAD));
  const cosH = (Math.cos(90.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl));
  if (cosH > 1 || cosH < -1) return null;
  const H = Math.acos(cosH) / RAD;
  const noonMin = 720 - 4 * lon - eqTime; // minutes after 00:00 UTC
  const base = Date.UTC(year, month, day);
  return { sunrise: new Date(base + (noonMin - 4 * H) * 60000), sunset: new Date(base + (noonMin + 4 * H) * 60000) };
}

/** Sunrise and sunset for the local calendar day of `date`, and how we know them. */
export function getSunInfo(date: Date = new Date()): SunInfo {
  const loc = currentLocation();
  if (loc) {
    const s = solarTimes(date.getFullYear(), date.getMonth(), date.getDate(), loc.lat, loc.lon);
    if (s) return { ...s, source: loc.source };
  }
  const sunrise = new Date(date); sunrise.setHours(6, 0, 0, 0);
  const sunset = new Date(date); sunset.setHours(18, 0, 0, 0);
  return { sunrise, sunset, source: 'fixed' };
}

/**
 * All 24 planetary hours for the calendar day of `date` (default today):
 * 12 from that day's sunrise to sunset, then 12 from sunset to the next
 * sunrise. The first hour belongs to the day's ruler; the rest follow the
 * Chaldean order. `isCurrent` marks the hour that contains the real now.
 */
export function getPlanetaryHours(date?: Date): PlanetaryHourInfo[] {
  const now = new Date();
  const day = new Date(date || now);
  const next = new Date(day); next.setDate(next.getDate() + 1);

  const { sunrise, sunset } = getSunInfo(day);
  const nextSunrise = getSunInfo(next).sunrise;
  const dayHourMs = (sunset.getTime() - sunrise.getTime()) / 12;
  const nightHourMs = (nextSunrise.getTime() - sunset.getTime()) / 12;
  const startChaldeanIndex = CHALDEAN_ORDER.indexOf(DAY_RULERS[day.getDay()]);

  const hours: PlanetaryHourInfo[] = [];
  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const start = isDay ? sunrise.getTime() + i * dayHourMs : sunset.getTime() + (i - 12) * nightHourMs;
    const end = start + (isDay ? dayHourMs : nightHourMs);
    const planetKey = CHALDEAN_ORDER[(startChaldeanIndex + i) % 7];
    hours.push({
      hourNumber: (i % 12) + 1,
      planetKey,
      planet: PLANETS[planetKey],
      startTime: new Date(start),
      endTime: new Date(end),
      type: isDay ? 'day' : 'night',
      isCurrent: now.getTime() >= start && now.getTime() < end,
    });
  }
  return hours;
}

/**
 * The planetary hour active right now. Before sunrise the night still belongs
 * to yesterday's planetary day, so we look there when today has no match.
 */
export function getCurrentPlanetaryHour(): PlanetaryHourInfo | null {
  const today = getPlanetaryHours().find(h => h.isCurrent);
  if (today) return today;
  const y = new Date(); y.setDate(y.getDate() - 1);
  return getPlanetaryHours(y).find(h => h.isCurrent) || null;
}

export function formatHourTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'Local Time';
  }
}
