import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { Ritual } from './mockData';
import { isRecurring, occursOnDay, isOccurrenceDone, isOccurrenceSkipped } from './recurrence';
import { nextFullMoon, nextNewMoon, localDayKey } from '../utils/moonPhase';
import { tonightsWhisper } from '../utils/whispers';
import { getNextSeasonGate } from './lunarCycles';

// Phone notifications have three looks: 🕯 ritual reminders, 🌕🌑☀️ moon and
// sky, and 🪶 journal prompts in quotation marks.
const MOON_NAMES = [
  'Wolf Moon', 'Snow Moon', 'Worm Moon', 'Pink Moon', 'Flower Moon', 'Strawberry Moon',
  'Thunder Moon', 'Sturgeon Moon', 'Harvest Moon', "Hunter's Moon", 'Beaver Moon', 'Cold Moon',
];
const SEASON_LINE: Record<string, string> = {
  'Winter solstice': 'The longest night. The light returns.',
  'Spring equinox': 'Day and night stand equal. Plant what you want to bloom.',
  'Summer solstice': 'The longest day. The sun at its height.',
  'Autumn equinox': 'Balance returns. A night for gratitude.',
};

/**
 * Reminders: one planner for every platform.
 *
 * A "slot" is a moment in the user's LOCAL day when Grimoire may speak:
 *   advance  (morning time)  rituals 3 days / 1 day away
 *   morning  (morning time)  "You have a ritual scheduled today"
 *   evening  (evening time)  last reminder, only for rituals still uncompleted
 *   moon     (morning time)  full or new moon falls on this local day
 *   whisper  (journal time)  Tonight's Whisper journal prompt
 *
 * Slot times are built from the device's wall clock each time they are
 * evaluated, so they follow the user across timezones. Content is built at
 * SEND time from the live ritual list (web), which is what makes the evening
 * check honest: a ritual completed at 5pm is simply not in the 6:30pm list.
 * Several rituals on one day always collapse into one combined reminder.
 */

export type Lead = '3d' | '1d' | 'dayof';

export interface NotifSettings {
  /** Master switch for ritual reminders. Only true once permission is granted. */
  ritualReminders: boolean;
  threeDay: boolean;
  oneDay: boolean;
  morningOn: boolean;
  morningTime: string; // 'HH:MM' local
  eveningOn: boolean;
  eveningTime: string; // 'HH:MM' local
  moonAlerts: boolean;
  journalPrompts: boolean;
  journalTime: string; // 'HH:MM' local
}

export const DEFAULT_NOTIF_SETTINGS: NotifSettings = {
  ritualReminders: false,
  threeDay: true,
  oneDay: false,
  morningOn: true,
  morningTime: '09:00',
  eveningOn: true,
  eveningTime: '18:30',
  moonAlerts: false,
  journalPrompts: false,
  journalTime: '20:00',
};

export const MORNING_TIMES = ['07:00', '08:00', '09:00', '10:00'];
export const EVENING_TIMES = ['17:00', '18:00', '18:30', '19:30', '20:30'];
export const JOURNAL_TIMES = ['19:00', '20:00', '21:00', '22:00'];

const SETTINGS_KEY = 'grimoire_notif_settings';
const INBOX_KEY = 'grimoire_notif_inbox';
const DELIVERED_KEY = 'grimoire_notif_delivered';
const INBOX_MAX = 60;

// ── tiny pub/sub so the bell badge and settings screen stay live ──────────
type Listener = () => void;
const listeners = new Set<Listener>();
export function subscribeReminders(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function emit() { listeners.forEach(fn => { try { fn(); } catch {} }); }

// ── settings ──────────────────────────────────────────────────────────────
export async function loadNotifSettings(): Promise<NotifSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_NOTIF_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_NOTIF_SETTINGS };
  } catch {
    return { ...DEFAULT_NOTIF_SETTINGS };
  }
}

export async function saveNotifSettings(s: NotifSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  emit();
}

// ── permission ────────────────────────────────────────────────────────────
export type PermState = 'granted' | 'denied' | 'default' | 'unsupported';

export async function getPermission(): Promise<PermState> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || typeof (window as any).Notification === 'undefined') return 'unsupported';
    return (window as any).Notification.permission as PermState;
  }
  try {
    const N = await import('expo-notifications');
    const { status, canAskAgain } = await N.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    return canAskAgain === false || status === 'denied' ? 'denied' : 'default';
  } catch {
    return 'unsupported';
  }
}

/** Ask the OS/browser. Only ever called from an explicit user tap. */
export async function requestPermission(): Promise<PermState> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || typeof (window as any).Notification === 'undefined') return 'unsupported';
    try {
      const res = await (window as any).Notification.requestPermission();
      return res as PermState;
    } catch {
      return (window as any).Notification.permission as PermState;
    }
  }
  try {
    const N = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('rituals', { name: 'Ritual reminders', importance: N.AndroidImportance.DEFAULT }).catch(() => {});
    }
    const { status } = await N.requestPermissionsAsync();
    return status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

// ── time helpers (everything local) ───────────────────────────────────────
export function atLocalTime(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h || 0, m || 0, 0, 0);
}

export function formatClock(hhmm: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(atLocalTime(new Date(), hhmm));
}

export function formatDayAndClock(d: Date): string {
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(d);
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(d);
  return `${day} at ${time}`;
}

export function localTimezoneLabel(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz ? tz.replace(/_/g, ' ') : 'your local time';
  } catch {
    return 'your local time';
  }
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameLocalDay = (iso: string | undefined, day: Date) => !!iso && localDayKey(new Date(iso)) === localDayKey(day);

// ── which rituals a slot speaks for ───────────────────────────────────────
const isOpen = (r: Ritual) => r.status !== 'completed' && r.status !== 'dismissed';

/** Whether a ritual happens on the given local day: recurring rituals match
 *  by rule (and stay quiet once that occurrence is done or let pass). */
const happensOn = (r: Ritual, day: Date) =>
  isRecurring(r)
    ? occursOnDay(r, day) && !isOccurrenceDone(r, day) && !isOccurrenceSkipped(r, day)
    : sameLocalDay(r.scheduledDate, day);

/** The leads that apply to one ritual: its own override, else the global default. */
export function leadsFor(r: Pick<Ritual, 'reminderLeads'>, s: NotifSettings): Lead[] {
  if (Array.isArray(r.reminderLeads)) return r.reminderLeads;
  const out: Lead[] = [];
  if (s.threeDay) out.push('3d');
  if (s.oneDay) out.push('1d');
  out.push('dayof');
  return out;
}

const cleanName = (name: string) => name.replace(/\s*[—–]\s*/g, ', ').trim();

function nameList(rs: Ritual[]): string {
  const names = Array.from(new Set(rs.map(r => cleanName(r.name))));
  if (names.length <= 1) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export type SlotKind = 'advance' | 'morning' | 'evening' | 'moon' | 'whisper';

export interface ReminderMessage {
  key: string;        // unique per local day + kind, e.g. "am:2026-11-20"
  kind: SlotKind;
  fireAt: Date;
  title: string;
  body: string;
  url: string;
}

interface Slot {
  key: string;
  kind: SlotKind;
  fireAt: Date;
  /** Built at send time. Null means there is nothing to say. */
  build: (rituals: Ritual[]) => { title: string; body: string; url: string } | null;
}

/** Every slot that exists for one local day under these settings. */
export function slotsForDay(day: Date, s: NotifSettings): Slot[] {
  const dk = localDayKey(day);
  const slots: Slot[] = [];
  const urlFor = (rs: Ritual[]) => (rs.length === 1 ? `/ritual/${rs[0].id}` : '/(tabs)/rituals');

  if (s.ritualReminders) {
    if (s.morningOn) {
      slots.push({
        key: `am:${dk}`, kind: 'morning', fireAt: atLocalTime(day, s.morningTime),
        build: rituals => {
          const rs = rituals.filter(r => isOpen(r) && happensOn(r, day) && leadsFor(r, s).includes('dayof'));
          if (!rs.length) return null;
          return rs.length === 1
            ? { title: `\u{1F56F} Reminder \u00B7 ${cleanName(rs[0].name)}`, body: 'Tonight, after dark.', url: urlFor(rs) }
            : { title: `\u{1F56F} Reminder \u00B7 ${rs.length} rituals tonight`, body: `${nameList(rs)}.`, url: urlFor(rs) };
        },
      });
    }
    if (s.eveningOn) {
      slots.push({
        key: `pm:${dk}`, kind: 'evening', fireAt: atLocalTime(day, s.eveningTime),
        build: rituals => {
          const rs = rituals.filter(r => isOpen(r) && happensOn(r, day) && leadsFor(r, s).includes('dayof'));
          if (!rs.length) return null;
          return rs.length === 1
            ? { title: `\u{1F56F} Reminder \u00B7 ${cleanName(rs[0].name)}`, body: 'Still to do tonight.', url: urlFor(rs) }
            : { title: `\u{1F56F} Reminder \u00B7 ${rs.length} rituals still open`, body: `${nameList(rs)}.`, url: urlFor(rs) };
        },
      });
    }
    // Advance reminders ride the morning time, one combined message.
    slots.push({
      key: `adv:${dk}`, kind: 'advance', fireAt: atLocalTime(day, s.morningTime),
      build: rituals => {
        const in3 = rituals.filter(r => isOpen(r) && happensOn(r, addDays(day, 3)) && leadsFor(r, s).includes('3d'));
        const in1 = rituals.filter(r => isOpen(r) && happensOn(r, addDays(day, 1)) && leadsFor(r, s).includes('1d'));
        if (!in3.length && !in1.length) return null;
        const all = [...in1, ...in3];
        const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(addDays(day, 3));
        if (all.length === 1) {
          return {
            title: `\u{1F56F} Reminder \u00B7 ${cleanName(all[0].name)}`,
            body: in1.length ? 'Scheduled for tomorrow night.' : `In three nights, on ${weekday}.`,
            url: urlFor(all),
          };
        }
        const parts: string[] = [];
        if (in1.length) parts.push(`Tomorrow: ${nameList(in1)}.`);
        if (in3.length) parts.push(`${weekday}: ${nameList(in3)}.`);
        return { title: '\u{1F56F} Reminder \u00B7 Rituals ahead', body: parts.join(' '), url: urlFor(all) };
      },
    });
  }

  if (s.moonAlerts) {
    slots.push({
      key: `moon:${dk}`, kind: 'moon', fireAt: atLocalTime(day, s.morningTime),
      build: () => {
        const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
        const probe = new Date(start.getTime() - 1000);
        const full = nextFullMoon(probe);
        const neu = nextNewMoon(probe);
        const clock = (d: Date) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(d);
        if (localDayKey(full) === dk) return { title: '\u{1F315} Full moon tonight', body: `The ${MOON_NAMES[full.getMonth()]} rises at ${clock(full)}.`, url: '/(tabs)/planetary' };
        if (localDayKey(neu) === dk) return { title: '\u{1F311} New moon', body: 'Plant one intention tonight.', url: '/(tabs)/planetary' };
        const gate = getNextSeasonGate(probe);
        const gateDay = gate ? (([y, m, d]) => new Date(y, m - 1, d))(gate.date.split('-').map(Number)) : null;
        if (gate && gateDay && localDayKey(gateDay) === dk) return { title: `\u2600\uFE0F ${gate.name}`, body: SEASON_LINE[gate.name] || 'The wheel turns tonight.', url: '/(tabs)/planetary' };
        return null;
      },
    });
  }

  if (s.journalPrompts) {
    slots.push({
      key: `whisper:${dk}`, kind: 'whisper', fireAt: atLocalTime(day, s.journalTime),
      build: () => ({ title: "\u{1FAB6} Tonight's whisper", body: `\u201C${tonightsWhisper(atLocalTime(day, s.journalTime)).replace(/^[\u201C"]|[\u201D"]$/g, '')}\u201D`, url: '/(tabs)/journal' }),
    });
  }

  return slots;
}

/**
 * Native only: the reminders to hand to the OS scheduler for the coming days.
 * The OS cannot run code at send time, so content is frozen when planned; the
 * app re-plans on every ritual change, which is what removes an evening
 * reminder once its ritual is completed.
 */
export function planUpcoming(rituals: Ritual[], s: NotifSettings, now: Date = new Date(), days = 30, cap = 40): ReminderMessage[] {
  const out: ReminderMessage[] = [];
  for (let i = 0; i < days; i++) {
    for (const slot of slotsForDay(addDays(now, i), s)) {
      if (slot.fireAt.getTime() <= now.getTime()) continue;
      const msg = slot.build(rituals);
      if (msg) out.push({ key: slot.key, kind: slot.kind, fireAt: slot.fireAt, ...msg });
    }
  }
  return out.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime()).slice(0, cap);
}

/** Human list of when reminders will fire for one scheduled ritual. */
export function describeRitualReminders(r: Pick<Ritual, 'scheduledDate' | 'reminderLeads' | 'status'>, s: NotifSettings): string[] {
  if (!r.scheduledDate || !s.ritualReminders) return [];
  const leads = leadsFor(r, s);
  const day = new Date(r.scheduledDate);
  const now = Date.now();
  const lines: string[] = [];
  // Only reminders still ahead are listed; ones whose time has passed are not promised.
  const add = (at: Date, note: string) => { if (at.getTime() > now) lines.push(`${formatDayAndClock(at)} (${note})`); };
  if (leads.includes('3d')) add(atLocalTime(addDays(day, -3), s.morningTime), '3 days before');
  if (leads.includes('1d')) add(atLocalTime(addDays(day, -1), s.morningTime), 'the day before');
  if (leads.includes('dayof')) {
    if (s.morningOn) add(atLocalTime(day, s.morningTime), 'morning of');
    if (s.eveningOn) add(atLocalTime(day, s.eveningTime), 'last reminder, only if not yet completed');
  }
  return lines;
}

// ── inbox ─────────────────────────────────────────────────────────────────
export interface InboxItem {
  id: string;
  kind: SlotKind;
  at: string; // ISO instant the reminder was due
  title: string;
  body: string;
  url: string;
  read: boolean;
  sample?: boolean; // demo build only: never mistaken for a real reminder
}

export async function getInbox(): Promise<InboxItem[]> {
  try {
    const raw = await AsyncStorage.getItem(INBOX_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function setInbox(list: InboxItem[]) {
  await AsyncStorage.setItem(INBOX_KEY, JSON.stringify(list.slice(0, INBOX_MAX)));
  emit();
}

export async function addInboxItem(item: InboxItem): Promise<void> {
  const list = await getInbox();
  if (list.some(i => i.id === item.id)) return;
  await setInbox([item, ...list].sort((a, b) => (a.at < b.at ? 1 : -1)));
}

export async function markInboxRead(id?: string): Promise<void> {
  const list = await getInbox();
  await setInbox(list.map(i => (!id || i.id === id ? { ...i, read: true } : i)));
}

export async function clearInbox(): Promise<void> {
  await setInbox([]);
}

export async function unreadCount(): Promise<number> {
  return (await getInbox()).filter(i => !i.read).length;
}

/** Demo build: a few clearly labeled sample reminders, so the inbox is not empty. */
export async function seedSampleInbox(): Promise<void> {
  const list = await getInbox();
  if (list.length) return;
  const now = new Date();
  const mk = (n: number, kind: SlotKind, hhmm: string, daysAgo: number, title: string, body: string, read: boolean): InboxItem => ({
    id: `sample_${n}`, kind, at: atLocalTime(addDays(now, -daysAgo), hhmm).toISOString(), title, body, url: '/(tabs)/rituals', read, sample: true,
  });
  await setInbox([
    mk(1, 'morning', '09:00', 0, '\u{1F56F} Reminder \u00B7 Honey Jar Sweetening', 'Tonight, after dark.', false),
    mk(2, 'advance', '09:00', 1, '\u{1F56F} Reminder \u00B7 Full Moon Release', 'In three nights, on Thursday.', true),
    mk(3, 'evening', '18:30', 2, '\u{1F56F} Reminder \u00B7 Florida Water Cleanse', 'Still to do tonight.', true),
  ]);
}

// ── web delivery (runs while Grimoire is open) ────────────────────────────
/** How late a system alert may still pop. Older ones go to the inbox only. */
const LATE_ALERT_MS = 90 * 60 * 1000;

async function getDelivered(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(DELIVERED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function showSystemAlert(msg: { key: string; title: string; body: string; url: string }, onOpen: (url: string) => void) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const N = (window as any).Notification;
  if (!N || N.permission !== 'granted') return;
  try {
    const n = new N(msg.title, { body: msg.body, tag: msg.key, icon: '/grimoire-icon-192.png' });
    n.onclick = () => { try { window.focus(); } catch {} onOpen(msg.url); n.close(); };
  } catch {
    // Some mobile browsers only allow alerts through a service worker; the
    // inbox entry still records the reminder.
  }
}

let ticking = false;

/**
 * Deliver every slot of today that is due and not yet delivered.
 * Completion is checked here, at send time, against the live ritual list.
 */
export async function deliverDueReminders(rituals: Ritual[], onOpen: (url: string) => void, now: Date = new Date()): Promise<ReminderMessage[]> {
  if (ticking) return [];
  ticking = true;
  const sent: ReminderMessage[] = [];
  try {
    const s = await loadNotifSettings();
    const perm = await getPermission();
    // Honest state: nothing is delivered unless permission is really granted.
    if (perm !== 'granted') return [];
    const delivered = await getDelivered();
    let changed = false;
    for (const slot of slotsForDay(now, s)) {
      if (slot.fireAt.getTime() > now.getTime() || delivered[slot.key]) continue;
      delivered[slot.key] = now.getTime();
      changed = true;
      const msg = slot.build(rituals);
      if (!msg) continue; // nothing to say (for example every ritual already completed)
      const full: ReminderMessage = { key: slot.key, kind: slot.kind, fireAt: slot.fireAt, ...msg };
      await addInboxItem({ id: slot.key, kind: slot.kind, at: slot.fireAt.toISOString(), title: msg.title, body: msg.body, url: msg.url, read: false });
      if (now.getTime() - slot.fireAt.getTime() <= LATE_ALERT_MS) showSystemAlert({ key: slot.key, ...msg }, onOpen);
      sent.push(full);
    }
    if (changed) {
      const cutoff = now.getTime() - 8 * 86400000;
      Object.keys(delivered).forEach(k => { if (delivered[k] < cutoff) delete delivered[k]; });
      await AsyncStorage.setItem(DELIVERED_KEY, JSON.stringify(delivered));
    }
  } finally {
    ticking = false;
  }
  return sent;
}

/**
 * Called when ritual reminders are switched on: slots of today that already
 * passed are marked delivered so enabling at 3pm does not replay the 9am
 * reminder. The evening check still fires if its time is still ahead.
 */
export async function markPastSlotsDelivered(now: Date = new Date()): Promise<void> {
  const s = await loadNotifSettings();
  const delivered = await getDelivered();
  for (const slot of slotsForDay(now, s)) {
    if (slot.fireAt.getTime() <= now.getTime() && !delivered[slot.key]) delivered[slot.key] = now.getTime();
  }
  await AsyncStorage.setItem(DELIVERED_KEY, JSON.stringify(delivered));
}
