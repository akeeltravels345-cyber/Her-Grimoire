import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform, AppState } from 'react-native';
import { buildStarterRituals } from '../services/starterRituals';
import { loadNotifSettings, getPermission, planUpcoming, subscribeReminders } from '../services/reminders';
import { DeletedRitualBundle, Ritual, JournalEntry, ManifestationRecord, ManifestationResult, StandaloneJournalEntry, LibraryRitual, Deity, Essence, Cycle, CycleSign, EssencePolarity, SignType, inferRitualType } from '../services/mockData';
import { getCycleWindow, getSeasonGateInWindow, toCycleId } from '../services/lunarCycles';
import { maybeSeedDemoPractice } from '../services/demoSeed';
import { pullPracticeData, syncedSetItem, stampAllLocal, schedulePushAll, clearRemotePracticeData, tombstoneAllLocal, rebaseSync } from '../services/practiceSync';
import { initImageResolver, flushImageUploads } from '../services/images';
import { askKey, findAskForRitual, findOpenAskByWords, mergeDuplicateOpenAsks } from '../services/asks';
import { isRecurring, collapseSeriesInstances, normalizeRecurring, completeOccurrence, skipOccurrence, reanchorRecurring, occurrencesBetween, calendarDaysBetween, isOccurrenceDone, isOccurrenceSkipped, dayKey as occDayKey } from '../services/recurrence';

// Ids must be unique even when several records are created in the same
// millisecond (e.g. rituals queued together while planning a month).
let __uidCounter = 0;
const uid = (): string => `${Date.now()}${(__uidCounter = (__uidCounter + 1) % 1000).toString().padStart(3, '0')}${Math.random().toString(36).slice(2, 5)}`;

/**
 * Repair records that were created in the same millisecond and so share an
 * id. Identical copies are dropped; different rituals get a fresh id (and a
 * fresh series id) so acting on one no longer acts on the other.
 */
function repairDuplicateIds<T extends { id: string; name?: string; seriesId?: string }>(list: T[]): { list: T[]; changed: boolean } {
  const seen = new Map<string, string>();
  let changed = false;
  const out: T[] = [];
  list.forEach((item, idx) => {
    const sig = JSON.stringify(item);
    if (!seen.has(item.id)) { seen.set(item.id, sig); out.push(item); return; }
    changed = true;
    if (seen.get(item.id) === sig) return; // exact duplicate
    const newId = `${item.id}r${idx}`;
    out.push({ ...item, id: newId, seriesId: item.seriesId ? 'series_' + newId : item.seriesId });
  });
  return { list: changed ? out : list, changed };
}
import { DEMO_SEED_ENABLED } from '../constants/featureFlags';
import { DAY_RULERS, getPlanetByKey } from '../constants/planetaryData';
import { PracticeCategory, DEFAULT_CATEGORIES, DEFAULT_CATEGORY_COLORS, DEFAULT_DEITIES, DEFAULT_DEITY_COLORS } from '../constants/config';

export interface JournalEntryType {
  id: string;
  label: string;
  icon: string;
}

const DEFAULT_MOODS = ['Empowered', 'Aligned', 'Renewed', 'Elevated', 'Balanced', 'Connected', 'Transformed', 'Inspired', 'Grounded', 'Amazed', 'Peaceful'];
const OLD_DEFAULT_MOODS = ['Peaceful', 'Grateful', 'Empowered', 'Grounded', 'Joyful', 'Connected']; // Old defaults for migration
const NEW_ONLY_MOODS = ['Aligned', 'Renewed', 'Balanced', 'Transformed', 'Inspired', 'Amazed']; // Moods unique to new defaults
const MOODS_KEY = 'grimoire_moods';
const CORE_CATEGORIES_KEY = 'grimoire_core_categories';

/**
 * Migration: Reset moods if they're still the old defaults (with possible custom additions)
 */
function migrateMoodsData(loadedMoods: any[]): string[] {
  if (!Array.isArray(loadedMoods) || loadedMoods.length === 0) {
    return DEFAULT_MOODS;
  }

  // Check if we have at least 4 of the 6 old default moods (allows for some custom moods mixed in)
  const oldDefaultCount = loadedMoods.filter(m => OLD_DEFAULT_MOODS.includes(m)).length;

  // If we have 4+ of the old defaults, it's likely the old list - migrate to new defaults
  if (oldDefaultCount >= 4) {
    return DEFAULT_MOODS;
  }

  // Otherwise return as-is (likely mostly custom moods)
  return loadedMoods;
}

const DEFAULT_JOURNAL_TYPES: JournalEntryType[] = [
  { id: 'reflection', label: 'Reflection', icon: '\u{1F4D6}' },
  { id: 'dream', label: 'Dream', icon: '\u{1F319}' },
  { id: 'encounter', label: 'Encounter', icon: '\u{1F441}\uFE0F' },
  { id: 'insight', label: 'Insight', icon: '\u{1F4A1}' },
  
];

export interface MonthlySnapshot {
  month: string;
  label: string;
  intention: string;
  release: string;
  ritualIntention: string;
  reflection: string;
  intentionSet: boolean;
  coreCategoryResults: {
    categoryId: string;
    categoryName: string;
    completed: boolean;
    ritualsCompleted: number;
    ritualsScheduled: number;
  }[];
  totalScheduled: number;
  totalCompleted: number;
  totalMissed: number;
  completionRate: number;
  missedRituals: { id: string; name: string; scheduledDate: string; category: string; }[];
  completedRituals: { id: string; name: string; category: string; completedDate: string; }[];
  monthlyStreakCount: number;
  createdAt: string;
}

interface AppContextType {
  rituals: Ritual[];
  libraryRituals: LibraryRitual[];
  categories: PracticeCategory[];
  categoryColors: Record<string, string>;
  deities: Deity[];
  deityColors: Record<string, string>;
  manifestations: ManifestationRecord[];
  standaloneEntries: StandaloneJournalEntry[];
  isLoaded: boolean;
  addRitual: (ritual: Omit<Ritual, 'id' | 'createdAt' | 'timesPerformed' | 'journal'> & { status?: Ritual['status'] }) => void;
  updateRitual: (id: string, updates: Partial<Ritual>) => void;
  insertRituals: (records: Ritual[]) => void;
  deleteRitual: (id: string, deleteHistory?: boolean) => void;
  deleteFutureInSeries: (seriesId: string, fromDate: string) => void;
  deleteEntireSeries: (seriesId: string) => void;
  stopSchedule: (seriesId: string) => void;
  addJournalEntry: (ritualId: string, entry: Omit<JournalEntry, 'id'>, opts?: { markComplete?: boolean }) => void;
  updateJournalEntry: (ritualId: string, entryId: string, updates: Partial<JournalEntry>) => void;
  deleteJournalEntry: (ritualId: string, entryId: string) => void;
  updateStandaloneEntry: (id: string, updates: Partial<StandaloneJournalEntry>) => void;
  addManifestationResult: (ritualId: string, note: string, date: string, type: 'sign' | 'manifested', signType?: import('../services/mockData').SignType, imageUrl?: string, manifestationId?: string) => void;
  deleteManifestationResult: (manifestationId: string, resultId: string) => void;
  deleteManifestationRecord: (manifestationId: string) => void;
  updateManifestation: (manifestationId: string, updates: { intention?: string; category?: string }) => void;
  unspillManifestation: (manifestationId: string) => void;
  undoLastManifestationAction: (manifestationId: string) => void;
  getManifestations: () => ManifestationRecord[];
  addCategory: (category: PracticeCategory, color: string) => void;
  deleteCategory: (categoryId: string) => void;
  addDeity: (deity: Deity, color: string) => void;
  deleteDeity: (deityId: string) => void;
  addStandaloneEntry: (entry: Omit<StandaloneJournalEntry, 'id'>) => void;
  deleteStandaloneEntry: (id: string) => void;
  updateStatus: (ritualId: string, status: 'scheduled' | 'approaching' | 'completed' | 'overdue' | 'dismissed') => void;
  addLibraryRitual: (ritual: Omit<LibraryRitual, 'id' | 'createdAt' | 'timesPerformed'>) => string;
  updateLibraryRitual: (id: string, updates: Partial<LibraryRitual>) => void;
  deleteLibraryRitual: (id: string) => void;
  addToPractice: (libraryId: string, overrides?: { scheduledDate?: string; schedule?: LibraryRitual['schedule']; consecutiveDays?: number; tangibleOutcome?: string; extraAsks?: string[]; intention?: string; scheduleDetail?: string }) => void;
  journalEntryTypes: JournalEntryType[];
  addJournalEntryType: (type: JournalEntryType) => void;
  deleteJournalEntryType: (id: string) => void;
  moods: string[];
  addMood: (mood: string) => void;
  deleteMood: (mood: string) => void;
  coreCategories: string[];
  setCoreCategories: (ids: string[]) => void;
  monthlySnapshots: MonthlySnapshot[];
  monthlyIntentions: Record<string, { intention: string; release: string; ritualIntention: string; intentionSet: boolean; month: string }>;
  viewingMonth: string;
  setIntentionForMonth: (monthStr: string, intention: string, release: string, ritualIntention: string) => void;
  getIntentionForMonth: (monthStr: string) => { intention: string; release: string; ritualIntention: string; intentionSet: boolean; month: string };
  goToMonth: (offset: number) => void;
  setViewingMonthDirect: (monthStr: string) => void;
  currentMonthIntention: { intention: string; release: string; ritualIntention: string; intentionSet: boolean; month: string };
  setMonthlyIntention: (intention: string, release: string, ritualIntention: string) => void;
  monthlyStreak: number;
  saveReflection: (month: string, reflection: string) => void;
  isOnboarded: boolean;
  markOnboarded: () => void;
  seedStarterRituals: (availableCategoryIds: string[]) => void;
  rescheduleReminders: () => Promise<void>;
  deletedRituals: DeletedRitualBundle[];                 // the trash: restorable for 30 days
  restoreDeletedRituals: (bundleId: string) => void;
  purgeDeletedRitualBundle: (bundleId: string) => void;  // delete forever
  clearAllData: () => void;
  // ── Lunar cycle engine (docs/LUNAR-CYCLE-spec.md) ──
  essences: Essence[];
  activeEssence: Essence | null;
  cycles: Cycle[];
  currentCycle: Cycle | null;
  cyclesClosedStreak: number;                  // consecutive closed lunations — "moons of practice"
  setEssence: (title: string, polarity: EssencePolarity) => void;   // ends the previous essence, plants a new one
  carryEssence: () => void;                    // explicit carry at planting (silence also carries)
  planCycleRituals: (ritualIds: string[]) => void;                  // writes the Cycle Plan
  addCycleSign: (text: string, signType?: SignType, cosmicStamp?: string, imageUrl?: string) => void; // "I'm not sure yet" signs
  deleteCycleSign: (cycleId: string, signId: string) => void;
  markHarvestDone: () => void;                 // Full Moon ceremony completed
  closeCycle: (reflection?: string) => void;   // dark-moon recalibration; stamps seasonGate when the wheel turned
  markAskCameToPass: (manifestationId: string) => void;             // status → spilled + cameToPassAt
  markAskStirring: (manifestationId: string) => void;               // harvest answer: "It's stirring"
  releaseAsk: (manifestationId: string, viaSeasonGate?: boolean) => void; // released with honour
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'grimoire_rituals';
const CATEGORIES_KEY = 'grimoire_categories';
const COLORS_KEY = 'grimoire_category_colors';
const DEITIES_KEY = 'grimoire_deities';
const DEITY_COLORS_KEY = 'grimoire_deity_colors';
const MANIFESTATIONS_KEY = 'grimoire_manifestations';
const STANDALONE_KEY = 'grimoire_standalone_entries';
const NOTIF_IDS_KEY = 'grimoire_notification_ids';
// Scheduled reminder plan (key -> {notification id, content hash}), so a
// replan only touches the OS slots whose content actually changed.
const PLAN_MAP_KEY = 'grimoire_notification_plan';
const LIBRARY_KEY = 'grimoire_library';
const JOURNAL_TYPES_KEY = 'grimoire_journal_types';
const DATA_VERSION_KEY = 'grimoire_data_version';
const SNAPSHOTS_KEY = 'grimoire_monthly_snapshots';
const MONTHLY_INTENTION_KEY = 'grimoire_monthly_intention';
const MONTHLY_INTENTIONS_KEY = 'grimoire_monthly_intentions';
const VIEWING_MONTH_KEY = 'grimoire_viewing_month';
const ONBOARDED_KEY = 'grimoire_onboarded';
const ESSENCES_KEY = 'grimoire_essences';
const DELETED_RITUALS_KEY = 'grimoire_deleted_rituals';
const TRASH_RETENTION_DAYS = 30;
const CYCLES_KEY = 'grimoire_cycles';

const CURRENT_DATA_VERSION = '4';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('rituals', {
      name: 'Ritual reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  if (existingStatus === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

async function getStoredNotifIds(): Promise<Record<string, string[]>> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_IDS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function setStoredNotifIds(ids: Record<string, string[]>): Promise<void> {
  await AsyncStorage.setItem(NOTIF_IDS_KEY, JSON.stringify(ids));
}

/**
 * Migration: Convert legacy single-value categories/moods to arrays
 */
function migrateRitualsData(rituals: any[]): Ritual[] {
  return rituals.map(r => {
    // Migrate category → categories
    if (r.category && !r.categories) {
      return {
        ...r,
        categories: [r.category],
        category: undefined, // Remove legacy field
        deities: r.deities || [],
      };
    }
    // Ensure categories is always an array
    if (!r.categories) {
      return { ...r, categories: [], deities: r.deities || [] };
    }
    // Ensure deities is always an array
    if (!r.deities) {
      return { ...r, deities: [] };
    }
    return r;
  });
}

function migrateLibraryRitualsData(rituals: any[]): LibraryRitual[] {
  return rituals.map(r => {
    // Migrate category → categories
    if (r.category && !r.categories) {
      return {
        ...r,
        categories: [r.category],
        category: undefined, // Remove legacy field
        deities: r.deities || [],
      };
    }
    // Ensure categories is always an array
    if (!r.categories) {
      return { ...r, categories: [], deities: r.deities || [] };
    }
    // Ensure deities is always an array
    if (!r.deities) {
      return { ...r, deities: [] };
    }
    return r;
  });
}

function migrateJournalEntriesData(entries: any[]): JournalEntry[] {
  return entries.map(e => {
    // Migrate mood → moods
    if (e.mood && !e.moods) {
      return {
        ...e,
        moods: [e.mood],
        mood: undefined, // Remove legacy field
      };
    }
    // Ensure moods is always an array
    if (!e.moods) {
      return { ...e, moods: [] };
    }
    return e;
  });
}

function migrateStandaloneEntriesData(entries: any[]): StandaloneJournalEntry[] {
  return entries.map(e => {
    // Migrate mood → moods
    if (e.mood && !e.moods) {
      return {
        ...e,
        moods: [e.mood],
        mood: undefined, // Remove legacy field
      };
    }
    // Ensure moods is always an array (optional field)
    if (e.moods === undefined) {
      return { ...e, moods: [] };
    }
    return e;
  });
}

function migrateManifestationsData(manifestations: any[]): ManifestationRecord[] {
  return manifestations.map(m => {
    // Migrate category → categories
    if (m.category && !m.categories) {
      return {
        ...m,
        categories: [m.category],
        category: undefined, // Remove legacy field
        deities: m.deities || [],
      };
    }
    // Ensure categories is always an array
    if (!m.categories) {
      return { ...m, categories: [], deities: m.deities || [] };
    }
    // Ensure deities is always an array
    if (!m.deities) {
      return { ...m, deities: [] };
    }
    return m;
  });
}

/**
 * Migration: Reset deities to new defaults if they're all from the old auto-populated list
 * Old IDs: spirit_guides, moon_goddess, sun_god, ascended_masters, earth_goddess,
 *          divine_masculine, divine_feminine, archangels, nature_spirits, (ancestors was in old list too)
 */
function migrateDeities(stored: any[]): Deity[] {
  if (!Array.isArray(stored) || stored.length === 0) {
    return DEFAULT_DEITIES;
  }

  const oldAutoPopulatedIds = [
    'spirit_guides', 'moon_goddess', 'sun_god', 'ascended_masters', 'earth_goddess',
    'divine_masculine', 'divine_feminine', 'archangels', 'nature_spirits', 'ancestors'
  ];

  // Check if all stored deities are from the old auto-populated list
  const allFromOldList = stored.every(d => oldAutoPopulatedIds.includes(d.id));

  // If all are from the old list (meaning user never added custom deities), reset to new defaults
  if (allFromOldList) {
    return DEFAULT_DEITIES;
  }

  // Otherwise, keep the stored deities (user has custom deities mixed in)
  return stored;
}

async function cancelNotificationsForRitual(ritualId: string): Promise<void> {
  const stored = await getStoredNotifIds();
  const ids = stored[ritualId] || [];
  for (const nId of ids) {
    await Notifications.cancelScheduledNotificationAsync(nId).catch(() => {});
  }
  delete stored[ritualId];
  await setStoredNotifIds(stored);
}

/**
 * Get current month as YYYY-MM string
 */
function getCurrentMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

async function scheduleRemindersForRitual(ritual: { id: string; name: string; scheduledDate?: string; status: string; intention?: string }): Promise<void> {
  if (Platform.OS === 'web') return;

  if (!ritual.scheduledDate || ritual.status === 'completed') {
    await cancelNotificationsForRitual(ritual.id);
    return;
  }

  await cancelNotificationsForRitual(ritual.id);

  const scheduledTime = new Date(ritual.scheduledDate);
  const now = new Date();
  const newIds: string[] = [];

  const threeDaysBefore = new Date(scheduledTime);
  threeDaysBefore.setDate(threeDaysBefore.getDate() - 3);
  threeDaysBefore.setHours(9, 0, 0, 0);

  if (threeDaysBefore > now) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Three nights away',
          body: `${ritual.name} falls on ${NOTIF_WEEKDAYS[new Date(scheduledTime).getDay()]}. Begin preparing your space.`,
          data: { ritualId: ritual.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: threeDaysBefore },
      });
      newIds.push(id);
    } catch {}
  }

  const eveBefore = new Date(scheduledTime);
  eveBefore.setDate(eveBefore.getDate() - 1);
  eveBefore.setHours(18, 0, 0, 0);

  if (eveBefore > now) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Tomorrow night',
          body: `${ritual.name} is tomorrow. Gather what you need tonight.`,
          data: { ritualId: ritual.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: eveBefore },
      });
      newIds.push(id);
    } catch {}
  }

  const dayOf = new Date(scheduledTime);
  dayOf.setHours(9, 0, 0, 0);

  if (dayOf > now) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `Tonight \u00B7 ${ritual.name}`,
          body: `${getPlanetByKey(DAY_RULERS[new Date(scheduledTime).getDay()]).name} rules today. ${ritual.intention ? `${ritual.intention.replace(/[.!]+$/, '')}.` : 'Set your space when the night comes.'} \u2726`,
          data: { ritualId: ritual.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: dayOf },
      });
      newIds.push(id);
    } catch {}
  }

  if (newIds.length > 0) {
    const stored = await getStoredNotifIds();
    stored[ritual.id] = newIds;
    await setStoredNotifIds(stored);
  }
}

// \u2500\u2500 Cadence notifications (V1 sketch set): set intentions on the 1st,
// review the month near its close, and a gentle nudge after quiet weeks.
// Idempotent: each run cancels and reschedules its own reserved ids.
const NOTIF_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NOTIF_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const CADENCE_KEYS = {
  intentions: '_cadence_set_intentions',
  review: '_cadence_month_review',
  inactivity: '_cadence_inactivity',
} as const;

async function ensureCadenceNotifications(lastActivityISO: string | null) {
  if (Platform.OS === 'web') return; // local notifications are native-only; PWA push comes later
  try {
    const stored = await getStoredNotifIds();
    for (const key of Object.values(CADENCE_KEYS)) {
      for (const id of stored[key] || []) {
        try { await Notifications.cancelScheduledNotificationAsync(id); } catch {}
      }
      delete stored[key];
    }

    const now = new Date();

    // Set intentions: 10:00 on the 1st of next month
    const firstOfNext = new Date(now.getFullYear(), now.getMonth() + 1, 1, 10, 0, 0);
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'A new month opens',
          body: `What will you call in this ${NOTIF_MONTHS[firstOfNext.getMonth()]}? Speak your intention. \u2726`,
          data: { screen: 'monthly-intention' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: firstOfNext },
      });
      stored[CADENCE_KEYS.intentions] = [id];
    } catch {}

    // Review your month: 18:00 three days before this month ends (or next month's if passed)
    const mkReviewDate = (year: number, month: number) => {
      const lastDay = new Date(year, month + 1, 0).getDate();
      return new Date(year, month, lastDay - 2, 18, 0, 0);
    };
    let review = mkReviewDate(now.getFullYear(), now.getMonth());
    if (review <= now) review = mkReviewDate(now.getFullYear(), now.getMonth() + 1);
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `${NOTIF_MONTHS[review.getMonth()]} is closing`,
          body: 'Three nights left. Come see what came through this month.',
          data: { screen: 'month-review' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: review },
      });
      stored[CADENCE_KEYS.review] = [id];
    } catch {}

    // Inactivity nudge: 7 days after the last logged ritual (re-armed on every log)
    const last = lastActivityISO ? new Date(lastActivityISO) : now;
    const nudge = new Date(Math.max(last.getTime(), now.getTime() - 6 * 24 * 60 * 60 * 1000));
    nudge.setDate(nudge.getDate() + 7);
    nudge.setHours(10, 0, 0, 0);
    if (nudge > now) {
      try {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: 'The altar is quiet',
            body: 'It has been a week since your last working. One small ritual is enough.',
            data: { screen: 'home' },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: nudge },
        });
        stored[CADENCE_KEYS.inactivity] = [id];
      } catch {}
    }

    await setStoredNotifIds(stored);
  } catch {}
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [rituals, setRituals] = useState<Ritual[]>([]);
  const [categories, setCategories] = useState<PracticeCategory[]>(DEFAULT_CATEGORIES);
  const [categoryColors, setCategoryColors] = useState<Record<string, string>>(DEFAULT_CATEGORY_COLORS);
  const [deities, setDeities] = useState<Deity[]>(DEFAULT_DEITIES);
  const [deityColors, setDeityColors] = useState<Record<string, string>>(DEFAULT_DEITY_COLORS);
  const [manifestations, setManifestations] = useState<ManifestationRecord[]>([]);
  const [essences, setEssences] = useState<Essence[]>([]);
  const [deletedRituals, setDeletedRituals] = useState<DeletedRitualBundle[]>([]);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [standaloneEntries, setStandaloneEntries] = useState<StandaloneJournalEntry[]>([]);
  const [libraryRituals, setLibraryRituals] = useState<LibraryRitual[]>([]);
  const [journalEntryTypes, setJournalEntryTypes] = useState<JournalEntryType[]>(DEFAULT_JOURNAL_TYPES);
  const [moods, setMoods] = useState<string[]>(DEFAULT_MOODS);
  const [coreCategories, setCoreCategoriesState] = useState<string[]>([]);
  const [monthlySnapshots, setMonthlySnapshots] = useState<MonthlySnapshot[]>([]);
  const [monthlyIntentions, setMonthlyIntentions] = useState<Record<string, { intention: string; release: string; ritualIntention: string; intentionSet: boolean; month: string }>>({});
  const [viewingMonth, setViewingMonth] = useState<string>(getCurrentMonthStr());
  const [currentMonthIntention, setCurrentMonthIntention] = useState({ intention: '', release: '', ritualIntention: '', intentionSet: false, month: '' });
  // Starts false; the stored flag flips it. New installs see onboarding.
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const hasRequestedPermissions = useRef(false);

  // Notification permission is never requested at startup. It is asked only
  // when the user taps enable in Profile (see components/NotificationSettings).

  // Read every stored key into React state. Used at boot and again after a
  // foreground pull applies changes from another device. Idempotent: the
  // collapse/normalize migrations are cheap no-ops once applied.
  const hydrateFromStorage = useCallback(async () => {
    try {
        await rebaseSync(); // writes are diffed against what state is loaded from
        const [ritualData, catData, colorData, deityData, deityColorData, manifData, standaloneData, libraryData] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(CATEGORIES_KEY),
          AsyncStorage.getItem(COLORS_KEY),
          AsyncStorage.getItem(DEITIES_KEY),
          AsyncStorage.getItem(DEITY_COLORS_KEY),
          AsyncStorage.getItem(MANIFESTATIONS_KEY),
          AsyncStorage.getItem(STANDALONE_KEY),
          AsyncStorage.getItem(LIBRARY_KEY),
        ]);
        let loadedRituals: Ritual[] | null = null;
        if (ritualData) {
          try {
            const parsed = JSON.parse(ritualData);
            const migrated = migrateRitualsData(parsed);
            // Also migrate journal entries within each ritual, and backfill the
            // working/standing split for rituals created before the cycle engine
            loadedRituals = migrated.map(r => ({
              ...r,
              journal: migrateJournalEntriesData(r.journal || []),
              type: r.type ?? inferRitualType(r),
            }));
          } catch {}
        }
        if (catData) { try { setCategories(JSON.parse(catData)); } catch {} }
        if (colorData) { try { setCategoryColors(JSON.parse(colorData)); } catch {} }
        if (deityData) {
          try {
            const parsed = JSON.parse(deityData);
            const migrated = migrateDeities(parsed);
            setDeities(migrated);
          } catch {}
        }
        if (deityColorData) { try { setDeityColors(JSON.parse(deityColorData)); } catch {} }
        let loadedManifs: ManifestationRecord[] = [];
        if (manifData) {
          try {
            const parsed = JSON.parse(manifData);
            const migrated = migrateManifestationsData(parsed);
            // One ask per wording: fold open duplicates (same words) into the oldest.
            loadedManifs = mergeDuplicateOpenAsks(migrated);
          } catch {}
        }
        // Collapse clone-propagated series into single rule records (one-time
        // after the recurrence rewrite, then a cheap no-op) and recompute each
        // recurring ritual's current due date so stale misses lapse quietly.
        if (loadedRituals) {
          loadedRituals = repairDuplicateIds(loadedRituals as Ritual[]).list;
          const collapsed = collapseSeriesInstances(loadedRituals, loadedManifs);
          if (collapsed.changed) {
            // One-time local safety net: keep the pre-collapse data on this
            // device (never synced) in case anything needs recovering.
            try {
              const existing = await AsyncStorage.getItem('grimoire_precollapse_backup');
              if (!existing && ritualData) {
                await AsyncStorage.setItem('grimoire_precollapse_backup', JSON.stringify({ at: new Date().toISOString(), rituals: ritualData, manifestations: manifData || '[]' }));
              }
            } catch {}
          }
          setRituals(collapsed.rituals);
          setManifestations(collapsed.manifestations);
        } else if (manifData) {
          setManifestations(loadedManifs);
        }
        if (standaloneData) {
          try {
            const parsed = JSON.parse(standaloneData);
            const migrated = migrateStandaloneEntriesData(parsed);
            setStandaloneEntries(migrated);
          } catch {}
        }
        if (libraryData) {
          try {
            const parsed = JSON.parse(libraryData);
            const migrated = migrateLibraryRitualsData(parsed);
            setLibraryRituals(migrated);
          } catch {}
        }
        const [essData, cycleData] = await Promise.all([
          AsyncStorage.getItem(ESSENCES_KEY),
          AsyncStorage.getItem(CYCLES_KEY),
        ]);
        if (essData) { try { setEssences(JSON.parse(essData)); } catch {} }
        if (cycleData) { try { setCycles(JSON.parse(cycleData)); } catch {} }
        const trashData = await AsyncStorage.getItem(DELETED_RITUALS_KEY);
        if (trashData) {
          try {
            const cutoff = Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
            const kept = (JSON.parse(trashData) as DeletedRitualBundle[]).filter(b => new Date(b.deletedAt).getTime() > cutoff);
            setDeletedRituals(kept);
          } catch {}
        }
        const journalTypesData = await AsyncStorage.getItem(JOURNAL_TYPES_KEY);
        if (journalTypesData) { try { setJournalEntryTypes(JSON.parse(journalTypesData)); } catch {} }
        const moodsData = await AsyncStorage.getItem(MOODS_KEY);
        if (moodsData) {
          try {
            const loadedMoods = JSON.parse(moodsData);
            const migratedMoods = migrateMoodsData(loadedMoods);
            setMoods(migratedMoods);
          } catch {
            setMoods(DEFAULT_MOODS);
          }
        } else {
          setMoods(DEFAULT_MOODS);
        }

        // Load core categories
        const loadedCats: PracticeCategory[] = catData ? JSON.parse(catData) : DEFAULT_CATEGORIES;
        const coreCatData = await AsyncStorage.getItem(CORE_CATEGORIES_KEY);
        if (coreCatData) {
          try { setCoreCategoriesState(JSON.parse(coreCatData)); } catch {}
        } else {
          const coreNames = ['money work', 'glamour', 'unblocking', 'protection'];
          const defaults = loadedCats
            .filter(c => coreNames.some(n => c.name.toLowerCase().includes(n)))
            .map(c => c.id)
            .slice(0, 4);
          if (defaults.length < 4 && loadedCats.length > 0) {
            const remaining = loadedCats
              .filter(c => !defaults.includes(c.id))
              .map(c => c.id)
              .slice(0, 4 - defaults.length);
            defaults.push(...remaining);
          }
          setCoreCategoriesState(defaults);
        }

        // Load monthly snapshots
        const snapshotData = await AsyncStorage.getItem(SNAPSHOTS_KEY);
        if (snapshotData) { try { setMonthlySnapshots(JSON.parse(snapshotData)); } catch {} }
        const intentionData = await AsyncStorage.getItem(MONTHLY_INTENTION_KEY);
        if (intentionData) { try { setCurrentMonthIntention(JSON.parse(intentionData)); } catch {} }

        // Load monthly intentions (by month)
        const monthlyIntentionsData = await AsyncStorage.getItem(MONTHLY_INTENTIONS_KEY);
        if (monthlyIntentionsData) { try { setMonthlyIntentions(JSON.parse(monthlyIntentionsData)); } catch {} }

        // Load viewing month preference
        const viewingMonthData = await AsyncStorage.getItem(VIEWING_MONTH_KEY);
        if (viewingMonthData) { try { setViewingMonth(viewingMonthData); } catch {} }

        // Onboarding flag: only the stored flag marks a device as onboarded.
        // A fresh install (flag missing) goes through onboarding.
        const onboardedFlag = await AsyncStorage.getItem(ONBOARDED_KEY);
        setIsOnboarded(onboardedFlag === 'true');
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await maybeSeedDemoPractice(DEMO_SEED_ENABLED);
        // Hydrate from the user's profile before reading local storage, so a
        // fresh device (or cleared browser) restores the practice. No-op in
        // demo builds or when offline.
        try { await pullPracticeData(); } catch {}
        // Image refs resolve synchronously during render; prime the synced
        // filename -> cloud URL map first, then retry any pending uploads.
        try { await initImageResolver(); } catch {}
        flushImageUploads().catch(() => {});
        const storedVersion = await AsyncStorage.getItem(DATA_VERSION_KEY);

        if (storedVersion !== CURRENT_DATA_VERSION) {
          // Never delete user data on a version change. The per-field
          // migrations in the normal load path below normalize old shapes;
          // stamping the new version here just records that they ran.
          await AsyncStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VERSION);
        }

        await hydrateFromStorage();
      } catch {}
      setIsLoaded(true);
      // Baseline-stamp anything that existed before sync shipped, then push
      // the profile mirror up to date.
      stampAllLocal().catch(() => {});
      schedulePushAll();
    })();
  }, []);

  const scheduleChainRef = useRef<Promise<void>>(Promise.resolve());
  const scheduleAllReminders = useCallback(async () => {
    // Serialized: rapid ritual edits must not interleave schedule/cancel calls.
    const run = async () => {
      // Web delivers from the open app (components/ReminderEngine); only the
      // native builds hand reminders to the OS scheduler.
      if (Platform.OS === 'web') return;

      // One-time sweep of the old cancel-everything scheme: any non-cadence
      // ids in the legacy store are from before plan diffing and go away.
      const stored = await getStoredNotifIds();
      const cadenceKeys = new Set<string>(Object.values(CADENCE_KEYS));
      let legacySwept = false;
      const keptStored: Record<string, string[]> = {};
      for (const [key, ids] of Object.entries(stored)) {
        if (cadenceKeys.has(key)) { keptStored[key] = ids; continue; }
        legacySwept = true;
        for (const nId of ids) await Notifications.cancelScheduledNotificationAsync(nId).catch(() => {});
      }
      if (legacySwept) await setStoredNotifIds(keptStored);

      const settings = await loadNotifSettings();
      const perm = await getPermission();
      let prevPlan: Record<string, { id: string; hash: string }> = {};
      try { prevPlan = JSON.parse((await AsyncStorage.getItem(PLAN_MAP_KEY)) || '{}'); } catch {}
      const nextPlan: Record<string, { id: string; hash: string }> = {};

      if (perm === 'granted') {
        // Combined per-day reminders, re-planned on every ritual change so
        // completing a ritual removes its evening check. Only slots whose
        // content actually changed touch the OS scheduler.
        const planned = planUpcoming(rituals, settings);
        for (const m of planned) {
          const hash = `${m.fireAt.toISOString()}|${m.title}|${m.body}|${m.url}`;
          const old = prevPlan[m.key];
          if (old && old.hash === hash) { nextPlan[m.key] = old; continue; }
          if (old) await Notifications.cancelScheduledNotificationAsync(old.id).catch(() => {});
          try {
            const id = await Notifications.scheduleNotificationAsync({
              content: { title: m.title, body: m.body, data: { url: m.url } },
              trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: m.fireAt },
            });
            nextPlan[m.key] = { id, hash };
          } catch {}
        }
      }
      // Slots that no longer exist (or everything, if permission was revoked)
      for (const [key, v] of Object.entries(prevPlan)) {
        if (!nextPlan[key]) await Notifications.cancelScheduledNotificationAsync(v.id).catch(() => {});
      }
      await AsyncStorage.setItem(PLAN_MAP_KEY, JSON.stringify(nextPlan)).catch(() => {});
    };
    scheduleChainRef.current = scheduleChainRef.current.then(run).catch(() => {});
    return scheduleChainRef.current;
  }, [rituals]);

  useEffect(() => {
    if (isLoaded) {
      syncedSetItem(STORAGE_KEY, JSON.stringify(rituals));
      scheduleAllReminders();
    }
  }, [rituals, isLoaded]);
  // Re-plan when notification settings change, and when the app returns to
  // the foreground (covers travel to a new timezone: slots are local time).
  // Coming back to the foreground: pull what other devices pushed while we
  // were away and rehydrate if anything landed. Throttled; never at boot
  // (the load effect already pulled).
  const lastForegroundPullRef = useRef(Date.now());
  const foregroundSync = useCallback(async () => {
    if (Date.now() - lastForegroundPullRef.current < 60 * 1000) return;
    lastForegroundPullRef.current = Date.now();
    try {
      const changed = await pullPracticeData();
      if (changed.length > 0) {
        await initImageResolver();
        await hydrateFromStorage();
      }
    } catch {}
  }, [hydrateFromStorage]);

  // Recurring due dates are derived from the calendar, so they must be
  // recomputed whenever the day may have changed: on foreground, on web tab
  // focus, and at the turn of the day while the app stays open.
  const rollRecurringForward = useCallback(() => {
    setRituals(prev => {
      let changed = false;
      const next = prev.map(r => {
        const n = normalizeRecurring(r);
        if (n !== r) changed = true;
        return n;
      });
      return changed ? next : prev;
    });
  }, []);
  useEffect(() => {
    if (!isLoaded) return;
    let lastDay = new Date().toDateString();
    const timer = setInterval(() => {
      const d = new Date().toDateString();
      if (d !== lastDay) { lastDay = d; rollRecurringForward(); }
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, [isLoaded, rollRecurringForward]);

  useEffect(() => {
    if (!isLoaded || Platform.OS === 'web') return;
    const unsub = subscribeReminders(() => { scheduleAllReminders(); });
    const sub = AppState.addEventListener('change', st => {
      if (st !== 'active') return;
      // Roll recurring due dates forward (a missed occurrence lapses quietly
      // once the next one arrives), then replan reminders.
      rollRecurringForward();
      scheduleAllReminders();
      flushImageUploads().catch(() => {});
      foregroundSync();
    });
    return () => { unsub(); sub.remove(); };
  }, [isLoaded, scheduleAllReminders, foregroundSync, rollRecurringForward]);

  // Web: the equivalent foreground moment is the tab regaining focus.
  useEffect(() => {
    if (!isLoaded || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onFocus = () => { rollRecurringForward(); foregroundSync(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isLoaded, foregroundSync, rollRecurringForward]);
  useEffect(() => { if (isLoaded) syncedSetItem(CATEGORIES_KEY, JSON.stringify(categories)); }, [categories, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(COLORS_KEY, JSON.stringify(categoryColors)); }, [categoryColors, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(DEITIES_KEY, JSON.stringify(deities)); }, [deities, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(DEITY_COLORS_KEY, JSON.stringify(deityColors)); }, [deityColors, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(MANIFESTATIONS_KEY, JSON.stringify(manifestations)); }, [manifestations, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(STANDALONE_KEY, JSON.stringify(standaloneEntries)); }, [standaloneEntries, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(LIBRARY_KEY, JSON.stringify(libraryRituals)); }, [libraryRituals, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(JOURNAL_TYPES_KEY, JSON.stringify(journalEntryTypes)); }, [journalEntryTypes, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(MOODS_KEY, JSON.stringify(moods)); }, [moods, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(CORE_CATEGORIES_KEY, JSON.stringify(coreCategories)); }, [coreCategories, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(SNAPSHOTS_KEY, JSON.stringify(monthlySnapshots)); }, [monthlySnapshots, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(MONTHLY_INTENTION_KEY, JSON.stringify(currentMonthIntention)); }, [currentMonthIntention, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(MONTHLY_INTENTIONS_KEY, JSON.stringify(monthlyIntentions)); }, [monthlyIntentions, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(VIEWING_MONTH_KEY, viewingMonth); }, [viewingMonth, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(ESSENCES_KEY, JSON.stringify(essences)); }, [essences, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(CYCLES_KEY, JSON.stringify(cycles)); }, [cycles, isLoaded]);
  useEffect(() => { if (isLoaded) syncedSetItem(DELETED_RITUALS_KEY, JSON.stringify(deletedRituals)); }, [deletedRituals, isLoaded]);

  // Keep the cadence notifications armed (set intentions, month review,
  // inactivity nudge). Re-runs when activity changes so the nudge re-arms.
  const lastActivityISO = useMemo(() => {
    let latest: string | null = null;
    rituals.forEach(r => {
      if (r.lastPerformed && (!latest || r.lastPerformed > latest)) latest = r.lastPerformed;
      r.journal.forEach(j => { if (!latest || j.date > latest) latest = j.date; });
    });
    return latest;
  }, [rituals]);
  useEffect(() => {
    if (!isLoaded) return;
    ensureCadenceNotifications(lastActivityISO);
  }, [isLoaded, lastActivityISO]);

  // ── Lunar cycle engine: ensure a Cycle record exists for the current lunation.
  // Silence carries by default — the previous cycle's essence flows into the new
  // one untouched, and its carriedCycles count ticks up. Runs on load and
  // whenever the lunation rolls over while the app is open.
  useEffect(() => {
    if (!isLoaded) return;
    const ensureCurrentCycle = () => {
      const w = getCycleWindow(new Date());
      setCycles(prev => {
        if (prev.some(c => c.id === w.id)) return prev;
        const sorted = [...prev].sort((a, b) => b.newMoonAt.localeCompare(a.newMoonAt));
        const previous = sorted[0];
        const carriedEssenceId = previous?.essenceId;
        if (carriedEssenceId) {
          setEssences(es => es.map(e => e.id === carriedEssenceId ? { ...e, carriedCycles: e.carriedCycles + 1 } : e));
        }
        const fresh: Cycle = {
          id: w.id,
          newMoonAt: w.newMoonAt.toISOString(),
          fullMoonAt: w.fullMoonAt.toISOString(),
          nextNewMoonAt: w.nextNewMoonAt.toISOString(),
          essenceId: carriedEssenceId,
          plannedRitualIds: [],
          signs: [],
        };
        return [fresh, ...prev];
      });
    };
    ensureCurrentCycle();
    const interval = setInterval(ensureCurrentCycle, 60 * 60 * 1000); // hourly is plenty for a 29.5-day clock
    return () => clearInterval(interval);
  }, [isLoaded]);

  const currentCycle = React.useMemo(() => {
    const id = toCycleId(getCycleWindow(new Date()).newMoonAt);
    return cycles.find(c => c.id === id) || null;
  }, [cycles]);

  const activeEssence = React.useMemo(() => {
    if (currentCycle?.essenceId) {
      return essences.find(e => e.id === currentCycle.essenceId) || null;
    }
    return null;
  }, [currentCycle, essences]);

  // Consecutive closed lunations, walking back from the most recent closed one — "moons of practice"
  const cyclesClosedStreak = React.useMemo(() => {
    const closed = cycles.filter(c => c.closedAt).sort((a, b) => b.newMoonAt.localeCompare(a.newMoonAt));
    let streak = 0;
    let expectedNext: string | null = null;
    for (const c of closed) {
      if (expectedNext !== null && toCycleId(new Date(c.nextNewMoonAt)) !== expectedNext) break;
      streak++;
      expectedNext = c.id;
    }
    return streak;
  }, [cycles]);

  const setEssenceFn = useCallback((title: string, polarity: EssencePolarity) => {
    const now = new Date().toISOString();
    const newEssence: Essence = {
      id: 'es_' + Date.now().toString(36),
      title: title.trim(),
      polarity,
      createdAt: now,
      carriedCycles: 0,
    };
    setEssences(prev => [newEssence, ...prev.map(e => e.endedAt ? e : { ...e, endedAt: now })]);
    const cycleId = toCycleId(getCycleWindow(new Date()).newMoonAt);
    setCycles(prev => prev.map(c => c.id === cycleId ? { ...c, essenceId: newEssence.id } : c));
  }, []);

  const carryEssence = useCallback(() => {
    // Explicit carry at planting. The auto-carry effect has usually already done
    // the work; this exists so the ceremony's "Carry" answer is honoured even if
    // the cycle record predates an essence change.
    const cycleId = toCycleId(getCycleWindow(new Date()).newMoonAt);
    const active = essences.find(e => !e.endedAt);
    if (!active) return;
    setCycles(prev => prev.map(c => c.id === cycleId && c.essenceId !== active.id ? { ...c, essenceId: active.id } : c));
  }, [essences]);

  const planCycleRituals = useCallback((ritualIds: string[]) => {
    const cycleId = toCycleId(getCycleWindow(new Date()).newMoonAt);
    setCycles(prev => prev.map(c => c.id === cycleId ? { ...c, plannedRitualIds: ritualIds } : c));
  }, []);

  const addCycleSign = useCallback((text: string, signType?: SignType, cosmicStamp?: string, imageUrl?: string) => {
    const cycleId = toCycleId(getCycleWindow(new Date()).newMoonAt);
    const sign: CycleSign = {
      id: 'cs_' + Date.now().toString(36),
      noticedAt: new Date().toISOString(),
      text: text.trim(),
      signType,
      cosmicStamp,
      imageUrl,
    };
    setCycles(prev => prev.map(c => c.id === cycleId ? { ...c, signs: [sign, ...c.signs] } : c));
  }, []);

  const deleteCycleSign = useCallback((cycleId: string, signId: string) => {
    setCycles(prev => prev.map(c => c.id === cycleId ? { ...c, signs: c.signs.filter(s => s.id !== signId) } : c));
  }, []);

  const markHarvestDone = useCallback(() => {
    const cycleId = toCycleId(getCycleWindow(new Date()).newMoonAt);
    setCycles(prev => prev.map(c => c.id === cycleId && !c.harvestDoneAt ? { ...c, harvestDoneAt: new Date().toISOString() } : c));
  }, []);

  const closeCycle = useCallback((reflection?: string) => {
    const now = new Date();
    const cycleId = toCycleId(getCycleWindow(now).newMoonAt);
    setCycles(prev => prev.map(c => {
      if (c.id !== cycleId || c.closedAt) return c;
      // Season's turning attaches to the first recalibration on or after a
      // solstice/equinox: look back from this close to the previous close.
      const sorted = [...prev].filter(x => x.id !== c.id).sort((a, b) => b.newMoonAt.localeCompare(a.newMoonAt));
      const previousClose = sorted.find(x => x.closedAt)?.closedAt;
      const from = previousClose ? new Date(previousClose) : new Date(c.newMoonAt);
      const gate = getSeasonGateInWindow(from, now);
      return {
        ...c,
        reflection: reflection?.trim() || c.reflection,
        closedAt: now.toISOString(),
        seasonGate: gate?.name,
      };
    }));
  }, []);

  const markAskCameToPass = useCallback((manifestationId: string) => {
    setManifestations(prev => prev.map(m => m.id === manifestationId
      ? { ...m, status: 'spilled' as const, cameToPassAt: new Date().toISOString(), seasonDecision: undefined }
      : m));
  }, []);

  const markAskStirring = useCallback((manifestationId: string) => {
    setManifestations(prev => prev.map(m => m.id === manifestationId && m.status === 'brewing'
      ? { ...m, status: 'stirring' as const }
      : m));
  }, []);

  const releaseAsk = useCallback((manifestationId: string, viaSeasonGate?: boolean) => {
    setManifestations(prev => prev.map(m => m.id === manifestationId
      ? { ...m, releasedAt: new Date().toISOString(), seasonDecision: viaSeasonGate ? ('release' as const) : m.seasonDecision }
      : m));
  }, []);

  // Check for rituals that should now have manifestations created (rituals
  // scheduled for the current month). Runs when rituals or cycles change, NOT
  // on every manifestations change: all reads of the current asks happen
  // inside the updater against `prev`, so the effect never re-triggers itself
  // and logging a sign costs nothing here.
  useEffect(() => {
    if (!isLoaded) return;

    setManifestations(prev => {
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const w = getCycleWindow(now);
      const cycleId = toCycleId(w.newMoonAt);
      const currentEssenceId = cycles.find(c => c.id === cycleId)?.essenceId;

      const inCurrentMonth = (ritual: Ritual) => {
        if (!ritual.scheduledDate) return false;
        const d = new Date(ritual.scheduledDate);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      };

      // First pass: the primary ask. Standing rituals tend the practice and
      // never carry an ask. One ask per series, group, and wording.
      const seriesCreated = new Set<string>();
      const groupsCreated = new Set<string>();
      const wordsCreated = new Set<string>();
      const newManifests: ManifestationRecord[] = [];
      rituals.forEach(ritual => {
        if (ritual.type === 'standing') return;
        if (!ritual.tangibleOutcome || ritual.tangibleOutcome.trim().length === 0) return;
        if (!inCurrentMonth(ritual)) return;
        const wouldBeId = ritual.seriesId ? 'mf_series_' + ritual.seriesId : ritual.groupId ? 'mf_group_' + ritual.groupId : 'mf_' + ritual.id;
        if ((ritual.dismissedAskIds || []).includes(wouldBeId)) return; // deleted on purpose
        // Already cast toward an ask? (its series/group ask, its own, or an open ask with the same words)
        if (findAskForRitual(ritual, prev)) return;
        const key = askKey(ritual.tangibleOutcome);
        if (wordsCreated.has(key)) return;
        wordsCreated.add(key);
        if (ritual.seriesId) {
          if (seriesCreated.has(ritual.seriesId)) return;
          seriesCreated.add(ritual.seriesId);
        } else if (ritual.groupId) {
          if (groupsCreated.has(ritual.groupId)) return;
          groupsCreated.add(ritual.groupId);
        }
        newManifests.push({
          id: ritual.seriesId ? 'mf_series_' + ritual.seriesId : ritual.groupId ? 'mf_group_' + ritual.groupId : 'mf_' + ritual.id,
          ritualId: ritual.id,
          ritualName: ritual.name,
          intention: ritual.tangibleOutcome!.trim(),
          categories: ritual.categories && ritual.categories.length > 0 ? ritual.categories : (ritual.category ? [ritual.category] : []),
          deities: ritual.deities || [],
          status: 'brewing' as const,
          results: [],
          createdAt: new Date().toISOString(),
          essenceId: currentEssenceId,
          askedInCycleId: cycleId,
        });
      });

      // Second pass: extra asks. A ritual can carry more than one tangible
      // outcome; each distinct wording beyond the first gets its own ask.
      rituals.forEach(ritual => {
        if (ritual.type === 'standing' || !inCurrentMonth(ritual)) return;
        (ritual.extraAsks || []).forEach((words, i) => {
          const key = askKey(words);
          if (!key || wordsCreated.has(key)) return;
          if ((ritual.dismissedAskIds || []).includes('mf_x_' + ritual.id + '_' + i)) return; // deleted on purpose
          if (findOpenAskByWords(words, prev)) return;
          wordsCreated.add(key);
          newManifests.push({
            id: 'mf_x_' + ritual.id + '_' + i,
            ritualId: ritual.id,
            ritualName: ritual.name,
            intention: words.trim(),
            categories: ritual.categories && ritual.categories.length > 0 ? ritual.categories : (ritual.category ? [ritual.category] : []),
            deities: ritual.deities || [],
            status: 'brewing' as const,
            results: [],
            createdAt: new Date().toISOString(),
            essenceId: currentEssenceId,
            askedInCycleId: cycleId,
          });
        });
      });

      return newManifests.length > 0 ? [...newManifests, ...prev] : prev;
    });
  }, [isLoaded, rituals, cycles]);

  // Clean up orphaned manifestations (ones whose ritualId no longer exists, or old duplicates from groups/series)
  useEffect(() => {
    if (!isLoaded) return;

    setManifestations(prev => {
      const ritualIds = new Set(rituals.map(r => r.id));
      const seriesIds = new Set(rituals.map(r => r.seriesId).filter(Boolean));
      const groupIds = new Set(rituals.map(r => r.groupId).filter(Boolean));

      return prev.filter(m => {
        // Records kept through "Keep History" survive even without a ritual
        if (m.ritualDeleted) return true;
        // Keep new-format series manifestations (mf_series_...)
        if (m.id.startsWith('mf_series_')) {
          const seriesId = m.id.replace('mf_series_', '');
          return seriesIds.has(seriesId);
        }
        // Keep new-format group manifestations (mf_group_...)
        if (m.id.startsWith('mf_group_')) {
          const groupId = m.id.replace('mf_group_', '');
          return groupIds.has(groupId);
        }
        // Keep single ritual manifestations if the ritual exists
        return ritualIds.has(m.ritualId);
      });
    });
  }, [isLoaded]);

  const addRitual = (ritualInput: Omit<Ritual, 'id' | 'createdAt' | 'timesPerformed' | 'journal'> & { status?: Ritual['status'] }) => {
    // Rituals created before the add flow exposes a type picker get the backfill inference
    const ritual = { ...ritualInput, type: ritualInput.type ?? inferRitualType(ritualInput) };
    const id = uid();
    const seriesId = 'series_' + id;
    const shouldPropagate = ['daily', 'weekly', 'monthly', 'moon_phase'].includes(ritual.schedule);

    const numConsecutive = ritual.consecutiveDays || 1;
    const groupId = numConsecutive > 1 ? 'group_' + id : undefined;

    // Use the libraryId if provided, otherwise leave it undefined
    // Library saving is now handled explicitly via the user dialog in add-ritual.tsx
    const resolvedLibraryId = ritual.libraryId;

      // --- Consecutive days mode: create a group of entries ---
      if (numConsecutive > 1 && ritual.scheduledDate) {
        const baseDate = new Date(ritual.scheduledDate);
        const groupRituals: Ritual[] = [];

        for (let i = 0; i < numConsecutive; i++) {
          const d = new Date(baseDate);
          d.setDate(d.getDate() + i);
          groupRituals.push({
            ...ritual,
            id: i === 0 ? id : id + '_g' + (i + 1),
            name: `${ritual.name} \u2014 Day ${i + 1} of ${numConsecutive}`,
            groupId,
            consecutiveDays: numConsecutive,
            libraryId: resolvedLibraryId,
            createdAt: new Date().toISOString(),
            timesPerformed: 0,
            journal: [],
            status: 'scheduled',
            scheduledDate: d.toISOString(),
          });
        }
        setRituals(prev => [...groupRituals, ...prev]);
      } else {
        // --- Normal mode: one record, recurring or not. A recurring ritual
        // stores its rule (schedule + recurrenceAnchor); occurrences are
        // computed on demand instead of materialised as clone records.
        let newRitual: Ritual = {
          ...ritual,
          id,
          libraryId: resolvedLibraryId,
          createdAt: new Date().toISOString(),
          timesPerformed: 0,
          journal: [],
          status: ritual.status || 'scheduled',
          seriesId: shouldPropagate ? seriesId : undefined,
          recurrenceAnchor: shouldPropagate ? (ritual.scheduledDate || new Date().toISOString()) : undefined,
        };
        if (shouldPropagate) newRitual = normalizeRecurring(newRitual);
        setRituals(prev => [newRitual, ...prev]);
      }

      // Create manifestation with tangibleOutcome or ritual name as fallback
      const manifSource = (ritual.tangibleOutcome && ritual.tangibleOutcome.trim().length > 0)
        ? ritual.tangibleOutcome.trim()
        : ritual.name; // Use ritual name as default intention

      if (true) {  // Always create manifestation
        // Check if ritual is scheduled for this month or earlier
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        let shouldCreateManif = true;
        if (ritual.scheduledDate) {
          const ritualDate = new Date(ritual.scheduledDate);
          const ritualMonth = ritualDate.getMonth();
          const ritualYear = ritualDate.getFullYear();

          // Only create manifestation if ritual is in current month or earlier
          shouldCreateManif = (ritualYear < currentYear) || (ritualYear === currentYear && ritualMonth <= currentMonth);
        }

        if (shouldCreateManif) {
          // For series/group rituals, use seriesId/groupId as manifestation ID so all instances share one manifestation
          // For non-series/group rituals, use ritual ID
          // Use the local seriesId/groupId variables created in this function, not ritual properties
          const manifId = groupId ? 'mf_group_' + groupId : (shouldPropagate ? 'mf_series_' + seriesId : 'mf_' + id);

          // Check if manifestation already exists (for series/group, only create once)
          // One ask per wording: an open ask with the same words already covers this ritual.
          const manifAlreadyExists = manifestations.some(m => m.id === manifId) || Boolean(findOpenAskByWords(manifSource, manifestations));

          if (!manifAlreadyExists) {
            // Handle both old (category) and new (categories) formats
            const categories = ritual.categories && ritual.categories.length > 0
              ? ritual.categories
              : (ritual.category ? [ritual.category] : []);

            const newManif: ManifestationRecord = {
              id: manifId,
              ritualId: id, // Store the current (first) ritual ID for reference
              ritualName: ritual.name,
              intention: manifSource,
              deities: ritual.deities || [],
              categories,
              status: 'brewing',
              results: [],
              createdAt: new Date().toISOString(),
            };
            setManifestations(prev => [newManif, ...prev]);
          }
        }
      }
  };

  const updateRitual = (id: string, updates: Partial<Ritual>) => {
    setRituals(prev => prev.map(r => {
      if (r.id !== id) return r;
      // Recurring rituals live as one record: status taps and reschedules act
      // on the CURRENT occurrence, not the record itself.
      if (isRecurring(r)) {
        if (updates.status === 'completed') {
          const { status: _s, scheduledDate: _d, ...rest } = updates;
          const performed = r.scheduledDate || new Date().toISOString();
          return completeOccurrence({ ...r, ...rest, lastPerformed: performed, timesPerformed: r.timesPerformed + 1 }, performed);
        }
        if ((updates.status as any) === 'dismissed') {
          const { status: _s, scheduledDate: _d, ...rest } = updates;
          return skipOccurrence({ ...r, ...rest });
        }
        if (updates.scheduledDate && updates.scheduledDate !== r.scheduledDate) {
          const { scheduledDate: newDate, status: _s, ...rest } = updates;
          return reanchorRecurring({ ...r, ...rest }, newDate);
        }
        const next = { ...r, ...updates };
        // An edit that stops it repeating: drop the rule, or a later switch
        // back to repeating would snap to the old pattern's dates.
        if (!isRecurring(next)) return { ...next, recurrenceAnchor: undefined, recurrenceEndDate: undefined };
        return normalizeRecurring(next);
      }
      const merged = { ...r, ...updates };
      // An edit that turns a one-time ritual into a repeating one: the pattern
      // counts from the date it was given, never from a leftover anchor.
      return isRecurring(merged)
        ? normalizeRecurring({ ...merged, recurrenceAnchor: merged.scheduledDate || new Date().toISOString(), recurrenceEndDate: undefined })
        : merged;
    }));
    // The ask keeps its own copy of the ritual's name, wording, categories
    // and deities. Carry an edit across, or Results and the ask page go on
    // showing the old values.
    const before = rituals.find(r => r.id === id);
    const askChanged = updates.tangibleOutcome !== undefined && before && (updates.tangibleOutcome || '').trim() !== (before.tangibleOutcome || '').trim();
    if (updates.name || askChanged || updates.categories || updates.deities) {
      const oldWords = (before?.tangibleOutcome || '').trim();
      const newWords = (updates.tangibleOutcome || '').trim();
      setManifestations(prev => prev.map(m => {
        if (m.ritualId !== id) return m;
        let next = m;
        if (updates.name) next = { ...next, ritualName: updates.name };
        if (m.status !== 'spilled') {
          if (askChanged && newWords && (m.intention || '').trim() === (oldWords || before?.name || '')) next = { ...next, intention: newWords };
          if (updates.categories && updates.categories.length > 0) next = { ...next, categories: updates.categories };
          if (updates.deities) next = { ...next, deities: updates.deities };
        }
        return next;
      }));
    }
  };

  // Add fully-formed records (e.g. extra nights of a multi-day working).
  const insertRituals = (records: Ritual[]) => {
    if (!records.length) return;
    setRituals(prev => [...records.filter(n => !prev.some(x => x.id === n.id)), ...prev]);
  };

  // ── Recently deleted: every delete files a restorable bundle ──
  const fileDeletion = (scope: DeletedRitualBundle['scope'], label: string, removedRituals: Ritual[], removedManifs: ManifestationRecord[]) => {
    if (removedRituals.length === 0) return;
    const bundle: DeletedRitualBundle = {
      id: 'del_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      deletedAt: new Date().toISOString(),
      label: label.replace(/\s+\u2014 Day \d+ of \d+$/, ''),
      scope,
      rituals: removedRituals,
      manifestations: removedManifs,
    };
    setDeletedRituals(prev => [bundle, ...prev].slice(0, 50));
  };

  const restoreDeletedRituals = (bundleId: string) => {
    const bundle = deletedRituals.find(b => b.id === bundleId);
    if (!bundle) return;
    setRituals(prev => [...bundle.rituals.filter(r => !prev.some(x => x.id === r.id)), ...prev]);
    setManifestations(prev => {
      const restoredIds = new Set(bundle.rituals.map(r => r.id));
      const revived = bundle.manifestations.filter(m => !prev.some(x => x.id === m.id));
      return [...revived, ...prev.map(m => m.ritualDeleted && restoredIds.has(m.ritualId) ? { ...m, ritualDeleted: undefined } : m)];
    });
    setDeletedRituals(prev => prev.filter(b => b.id !== bundleId));
    scheduleAllReminders().catch(() => {});
  };

  const purgeDeletedRitualBundle = (bundleId: string) => {
    setDeletedRituals(prev => prev.filter(b => b.id !== bundleId));
  };

  const deleteRitual = (id: string, deleteHistory: boolean = true) => {
    const ritual = rituals.find(r => r.id === id);
    cancelNotificationsForRitual(id);
    if (ritual) {
      // File the restorable bundle BEFORE anything is removed. Mirrors the
      // removal logic below: manifestations leave only on a full delete of a
      // non-series ritual with no heir carrying the same ask.
      const trashKey = askKey(ritual.tangibleOutcome);
      const trashHeir = trashKey ? rituals.find(r => r.id !== id && askKey(r.tangibleOutcome) === trashKey) : undefined;
      const removedManifs = (deleteHistory && !ritual.seriesId && !ritual.groupId)
        ? manifestations.filter(m => m.ritualId === id && !(trashHeir && askKey(m.intention) === trashKey))
        : [];
      fileDeletion('ritual', ritual.name, [ritual], removedManifs);
    }
    if (!deleteHistory && ritual) {
      // "Keep History": journal entries live ON the ritual object, so move
      // them into standalone journal entries before the ritual goes.
      if (ritual.journal && ritual.journal.length > 0) {
        const preserved: StandaloneJournalEntry[] = ritual.journal.map(j => ({
          id: 'kept_' + ritual.id + '_' + j.id,
          date: j.date,
          title: ritual.name,
          notes: j.notes,
          moods: j.moods,
          tags: [],
          type: 'reflection',
          imageUrl: j.imageUrl,
        }));
        setStandaloneEntries(prev => [...preserved, ...prev]);
      }
      // Mark this ritual's manifestations so the orphan cleanup keeps them.
      const keepKey = askKey(ritual.tangibleOutcome);
      const keepHeir = keepKey ? rituals.find(r => r.id !== id && askKey(r.tangibleOutcome) === keepKey) : undefined;
      setManifestations(prev => prev.map(m => {
        // A shared ask moves to a ritual that is still cast toward it.
        if (keepHeir && m.ritualId === id && askKey(m.intention) === keepKey) return { ...m, ritualId: keepHeir.id };
        const belongs = m.ritualId === id
          || (ritual.seriesId && m.id === 'mf_series_' + ritual.seriesId)
          || (ritual.groupId && m.id === 'mf_group_' + ritual.groupId);
        return belongs ? { ...m, ritualDeleted: true } : m;
      }));
    }
    setRituals(prev => prev.filter(r => r.id !== id));
    if (deleteHistory) {
      // For series/group rituals, don't delete the shared manifestation here
      // (they should be deleted via deleteEntireSeries or when all group members are gone)
      if (!ritual?.seriesId && !ritual?.groupId) {
        // If another ritual is still cast toward the same ask, hand the ask to it
        // instead of deleting the ask (and every sign it has gathered).
        const key = askKey(ritual?.tangibleOutcome);
        const heir = key ? rituals.find(r => r.id !== id && askKey(r.tangibleOutcome) === key) : undefined;
        setManifestations(prev => heir
          ? prev.map(m => (m.ritualId === id && askKey(m.intention) === key ? { ...m, ritualId: heir.id } : m)).filter(m => m.ritualId !== id)
          : prev.filter(m => m.ritualId !== id));
      }
    }
  };

  // End a recurring schedule from a given date onward. The record stays (with
  // its journal and history); occurrences on or after the date simply stop.
  const deleteFutureInSeries = (seriesId: string, fromDate: string) => {
    setRituals(prev => prev.map(r => {
      if (r.seriesId !== seriesId || !isRecurring(r)) return r;
      return normalizeRecurring({ ...r, recurrenceEndDate: fromDate });
    }));
  };

  // Delete every ritual in a series (keeps completed data via journal entries already logged)
  const deleteEntireSeries = (seriesId: string) => {
    // Capture series ritual IDs before deletion
    const seriesRitualIds = rituals.filter(r => r.seriesId === seriesId).map(r => r.id);

    {
      const removedRituals = rituals.filter(r => r.seriesId === seriesId);
      const removedManifs = manifestations.filter(m => m.id === 'mf_series_' + seriesId || seriesRitualIds.includes(m.ritualId));
      fileDeletion('series', removedRituals[0]?.name || 'Ritual series', removedRituals, removedManifs);
    }

    setRituals(prev => {
      const toDelete = prev.filter(r => r.seriesId === seriesId);
      toDelete.forEach(r => cancelNotificationsForRitual(r.id));
      return prev.filter(r => r.seriesId !== seriesId);
    });
    // Clean up manifestations: delete series manifestation and any orphaned ritual-specific ones
    setManifestations(prev =>
      prev.filter(m => m.id !== 'mf_series_' + seriesId && !seriesRitualIds.includes(m.ritualId))
    );
  };

  // Stop a recurring schedule: future occurrences end, history stays.
  const stopSchedule = (seriesId: string) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    deleteFutureInSeries(seriesId, tomorrow.toISOString());
  };

  const addJournalEntry = (ritualId: string, entry: Omit<JournalEntry, 'id'>, opts?: { markComplete?: boolean }) => {
    const markComplete = opts?.markComplete !== false;
    const newEntry: JournalEntry = { ...entry, id: uid() };
    setRituals(prev => prev.map(r => {
      if (r.id !== ritualId) return r;
      const entryTime = new Date(entry.date).getTime();
      const currentLastPerformed = r.lastPerformed ? new Date(r.lastPerformed).getTime() : 0;
      const newLastPerformed = entryTime > currentLastPerformed ? entry.date : r.lastPerformed || entry.date;
      if (markComplete) {
        const performed = {
          ...r,
          journal: [newEntry, ...r.journal],
          lastPerformed: newLastPerformed,
          timesPerformed: r.timesPerformed + 1,
        };
        // A recurring ritual records the occurrence and rolls to the next one.
        if (isRecurring(r)) return completeOccurrence(performed, entry.date);
        return { ...performed, status: 'completed' as const };
      }
      return { ...r, journal: [newEntry, ...r.journal] };
    }));
  };

  const updateJournalEntry = (ritualId: string, entryId: string, updates: Partial<JournalEntry>) => {
    setRituals(prev => prev.map(r => {
      if (r.id !== ritualId) return r;
      return { ...r, journal: r.journal.map(e => e.id === entryId ? { ...e, ...updates } : e) };
    }));
  };

  const deleteJournalEntry = (ritualId: string, entryId: string) => {
    setRituals(prev => prev.map(r => {
      if (r.id !== ritualId) return r;
      return { ...r, journal: r.journal.filter(e => e.id !== entryId) };
    }));
  };

  const updateStandaloneEntry = (id: string, updates: Partial<StandaloneJournalEntry>) => {
    setStandaloneEntries(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  };

  const addManifestationResult = (ritualId: string, note: string, date: string, type: 'sign' | 'manifested', signType?: import('../services/mockData').SignType, imageUrl?: string, manifestationId?: string) => {
    const newResult: ManifestationResult = {
      id: 'mr_' + uid(),
      note,
      date,
      type,
      signType,
      imageUrl,
    };
    setManifestations(prev => prev.map(m => {
      // Series/group manifestations carry the FIRST instance's ritualId, so
      // callers that know the record pass its id; ritualId is the fallback.
      const matches = manifestationId ? m.id === manifestationId : m.ritualId === ritualId;
      if (!matches) return m;
      const newStatus = type === 'manifested' ? 'spilled' : m.status === 'spilled' ? 'spilled' : 'stirring';
      return {
        ...m,
        results: [...m.results, newResult],
        status: newStatus as ManifestationRecord['status'],
      };
    }));
  };

  const updateManifestation = (manifestationId: string, updates: { intention?: string; category?: string }) => {
    setManifestations(prev => prev.map(m => m.id !== manifestationId ? m : { ...m, ...updates }));
  };

  const deleteManifestationResult = (manifestationId: string, resultId: string) => {
    setManifestations(prev => prev.map(m => {
      if (m.id !== manifestationId) return m;
      const newResults = m.results.filter(r => r.id !== resultId);
      const newStatus: ManifestationRecord['status'] =
        newResults.some(r => r.type === 'manifested') ? 'spilled' :
        newResults.some(r => r.type === 'sign') ? 'stirring' : 'brewing';
      return { ...m, results: newResults, status: newStatus };
    }));
  };

  const primaryAskIdOf = (r: Ritual) => r.seriesId ? 'mf_series_' + r.seriesId : r.groupId ? 'mf_group_' + r.groupId : 'mf_' + r.id;
  const deleteManifestationRecord = (manifestationId: string) => {
    setManifestations(prev => prev.filter(m => m.id !== manifestationId));
    // Remember the choice on the ritual, or the next ritual change would
    // quietly re-create the ask the user just deleted (without its signs).
    setRituals(prev => prev.map(r => {
      const mine = primaryAskIdOf(r) === manifestationId || manifestationId.startsWith('mf_x_' + r.id + '_');
      if (!mine || (r.dismissedAskIds || []).includes(manifestationId)) return r;
      return { ...r, dismissedAskIds: [...(r.dismissedAskIds || []), manifestationId] };
    }));
  };

  const unspillManifestation = (manifestationId: string) => {
    setManifestations(prev => prev.map(m => {
      if (m.id !== manifestationId || m.status !== 'spilled') return m;
      // Find and remove the spill result (the 'manifested' type result)
      const newResults = m.results.filter(r => r.type !== 'manifested');
      // Determine new status based on remaining results
      const newStatus: ManifestationRecord['status'] =
        newResults.some(r => r.type === 'sign') ? 'stirring' : 'brewing';
      return { ...m, results: newResults, status: newStatus };
    }));
  };

  const undoLastManifestationAction = (manifestationId: string) => {
    setManifestations(prev => prev.map(m => {
      if (m.id !== manifestationId || m.results.length === 0) return m;
      // Remove the most recent result
      const newResults = m.results.slice(0, -1);
      // Recalculate status based on remaining results
      const newStatus: ManifestationRecord['status'] =
        newResults.some(r => r.type === 'manifested') ? 'spilled' :
        newResults.some(r => r.type === 'sign') ? 'stirring' : 'brewing';
      return { ...m, results: newResults, status: newStatus };
    }));
  };

  const getManifestations = () => manifestations;

  const addCategory = (category: PracticeCategory, color: string) => {
    setCategories(prev => [...prev, category]);
    setCategoryColors(prev => ({ ...prev, [category.id]: color }));
  };

  const deleteCategory = (categoryId: string) => {
    setCategories(prev => prev.filter(c => c.id !== categoryId));
    // A deleted category must not linger as a core practice chip.
    setCoreCategoriesState(prev => prev.includes(categoryId) ? prev.filter(c => c !== categoryId) : prev);
    setCategoryColors(prev => {
      const next = { ...prev };
      delete next[categoryId];
      return next;
    });
  };

  const addDeity = (deity: Deity, color: string) => {
    setDeities(prev => [...prev, deity]);
    setDeityColors(prev => ({ ...prev, [deity.id]: color }));
  };

  const deleteDeity = (deityId: string) => {
    setDeities(prev => prev.filter(d => d.id !== deityId));
    setDeityColors(prev => {
      const next = { ...prev };
      delete next[deityId];
      return next;
    });
  };

  const addStandaloneEntry = (entry: Omit<StandaloneJournalEntry, 'id'>) => {
    const newEntry: StandaloneJournalEntry = { ...entry, id: 'se_' + uid() };
    setStandaloneEntries(prev => [newEntry, ...prev]);
  };

  const deleteStandaloneEntry = (id: string) => {
    setStandaloneEntries(prev => prev.filter(e => e.id !== id));
  };

  // Backfill: practice rituals created outside the add-ritual flow (e.g. the
  // monthly intention quick-add) never reached the Library. Give every such
  // ritual a Library entry, deduped by name, and link it back via libraryId.
  useEffect(() => {
    if (!isLoaded) return;
    const orphans = rituals.filter(r => !r.libraryId && !r.noLibrary);
    if (orphans.length === 0) return;
    const cleanName = (n: string) => n.replace(/\s+\u2014 Day \d+ of \d+$/, '').trim();
    const byName = new Map<string, string>(); // lower name -> libraryId
    libraryRituals.forEach(l => byName.set(cleanName(l.name).toLowerCase(), l.id));
    const newEntries: LibraryRitual[] = [];
    const linkById = new Map<string, string>(); // ritual id -> libraryId
    orphans.forEach(r => {
      const nameKey = cleanName(r.name).toLowerCase();
      if (!nameKey) return;
      let libId = byName.get(nameKey);
      if (!libId) {
        libId = 'lib_bf_' + Date.now().toString(36) + '_' + newEntries.length;
        byName.set(nameKey, libId);
        newEntries.push({
          id: libId,
          name: cleanName(r.name),
          type: r.type,
          categories: r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []),
          deities: r.deities || [],
          description: r.description || '',
          intention: r.intention || '',
          tangibleOutcome: r.tangibleOutcome || '',
          ingredients: r.ingredients,
          schedule: r.schedule,
          scheduleDetail: r.scheduleDetail,
          createdAt: r.createdAt,
          timesPerformed: r.timesPerformed || 0,
          imageUrl: r.imageUrl,
          referenceImages: r.referenceImages,
        });
      }
      linkById.set(r.id, libId);
    });
    if (newEntries.length > 0) setLibraryRituals(prev => [...newEntries, ...prev]);
    setRituals(prev => prev.map(r => linkById.has(r.id) ? { ...r, libraryId: linkById.get(r.id) } : r));
  }, [isLoaded]);

  const addLibraryRitual = (ritual: Omit<LibraryRitual, 'id' | 'createdAt' | 'timesPerformed'>): string => {
    const id = 'lib_' + uid();
    const newLibRitual: LibraryRitual = {
      ...ritual,
      id,
      createdAt: new Date().toISOString(),
      timesPerformed: 0,
    };
    setLibraryRituals(prev => [newLibRitual, ...prev]);
    return id;
  };

  const updateLibraryRitual = (id: string, updates: Partial<LibraryRitual>) => {
    const before = libraryRituals.find(l => l.id === id);
    setLibraryRituals(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
    if (!before) return;
    // The spell is the source its scheduled castings were copied from. Carry
    // the edit to every casting that still matches the old spell for that
    // field, so a casting the user customised on purpose is left alone.
    const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    const FIELDS: (keyof LibraryRitual & keyof Ritual)[] = ['description', 'ingredients', 'categories', 'deities', 'imageUrl', 'referenceImages'];
    const renamed = new Map<string, string>();
    setRituals(prev => prev.map(r => {
      if (r.libraryId !== id) return r;
      let next = r;
      if (updates.name && updates.name !== before.name) {
        const suffix = (r.name.match(/\s+\u2014 Day \d+ of \d+$/) || [''])[0];
        const base = suffix ? r.name.slice(0, r.name.length - suffix.length) : r.name;
        if (base.trim() === before.name.trim()) { next = { ...next, name: updates.name + suffix }; renamed.set(r.id, updates.name); }
      }
      FIELDS.forEach(f => {
        if (!(f in updates)) return;
        if (same((r as any)[f], (before as any)[f]) && !same((updates as any)[f], (before as any)[f])) next = { ...next, [f]: (updates as any)[f] };
      });
      return next;
    }));
    if (updates.name && updates.name !== before.name) {
      const ids = new Set(rituals.filter(r => r.libraryId === id).map(r => r.id));
      setManifestations(prev => prev.map(m => ids.has(m.ritualId) && m.ritualName.replace(/\s+\u2014 Day \d+ of \d+$/, '').trim() === before.name.trim() ? { ...m, ritualName: updates.name! } : m));
    }
  };

  const deleteLibraryRitual = (id: string) => {
    // Find all practice instances of this library ritual
    const practiceInstances = rituals.filter(r => r.libraryId === id);

    // Remove library ritual
    setLibraryRituals(prev => prev.filter(r => r.id !== id));

    // Unlink practice instances (preserve history)
    if (practiceInstances.length > 0) {
      setRituals(prev => prev.map(r =>
        practiceInstances.some(pi => pi.id === r.id)
          ? { ...r, libraryId: undefined, noLibrary: true }
          : r
      ));
    }
  };

  const addJournalEntryType = (type: JournalEntryType) => {
    setJournalEntryTypes(prev => [...prev, type]);
  };

  const deleteJournalEntryType = (id: string) => {
    setJournalEntryTypes(prev => prev.filter(t => t.id !== id));
  };

  const addMood = (mood: string) => {
    const trimmed = mood.trim();
    if (!trimmed || moods.includes(trimmed)) return;
    setMoods(prev => [...prev, trimmed]);
  };

  const deleteMood = (mood: string) => {
    setMoods(prev => prev.filter(m => m !== mood));
  };

  const updateCoreCategories = (ids: string[]) => {
    const valid = ids.slice(0, 6);
    if (valid.length === 0) return;
    setCoreCategoriesState(valid);
  };

  const setIntentionForMonth = (monthStr: string, intention: string, release: string, ritualIntention: string) => {
    const intentionData = { intention, release, ritualIntention, intentionSet: true, month: monthStr };
    setMonthlyIntentions(prev => ({
      ...prev,
      [monthStr]: intentionData
    }));

    // If setting intentions for the current month, also update currentMonthIntention
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (monthStr === currentMonth) {
      setCurrentMonthIntention(intentionData);
    }
  };

  // Home's "this month's intention" is always read for the month it is now,
  // never from a saved copy that can be a month old on the 1st.
  const liveMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const currentMonthIntentionLive = monthlyIntentions[liveMonthKey]
    || (currentMonthIntention.month === liveMonthKey ? currentMonthIntention : { intention: '', release: '', ritualIntention: '', intentionSet: false, month: liveMonthKey });

  const getIntentionForMonth = (monthStr: string) => {
    return monthlyIntentions[monthStr] || { intention: '', release: '', ritualIntention: '', intentionSet: false, month: monthStr };
  };

  const goToMonth = (offset: number) => {
    // Navigate relative to the currently viewing month, not relative to today
    const [year, monthNum] = viewingMonth.split('-');
    let targetMonth = parseInt(monthNum) + offset;
    let targetYear = parseInt(year);

    // Handle year rollover
    while (targetMonth > 12) {
      targetMonth -= 12;
      targetYear += 1;
    }
    while (targetMonth < 1) {
      targetMonth += 12;
      targetYear -= 1;
    }

    const newMonth = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
    setViewingMonth(newMonth);
  };

  const setViewingMonthDirect = (monthStr: string) => {
    setViewingMonth(monthStr);
  };

  const setMonthlyIntention = (intention: string, release: string, ritualIntention: string) => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    setCurrentMonthIntention({ intention, release, ritualIntention, intentionSet: true, month });
    // Also save to monthlyIntentions for the reworked system
    setIntentionForMonth(month, intention, release, ritualIntention);
  };

  const buildMonthlySnapshot = useCallback((year: number, month: number): MonthlySnapshot => {
    const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);

    // One row per occurrence: recurring rituals expand over the month from
    // their rule; one-time rituals contribute their scheduled date.
    type Occ = { r: Ritual; id: string; dayISO: string; done: boolean; skipped: boolean };
    const occs: Occ[] = [];
    rituals.forEach(r => {
      if (isRecurring(r)) {
        calendarDaysBetween(r, monthStart, monthEnd).forEach(day => {
          occs.push({
            r,
            id: `${r.id}@${occDayKey(day)}`,
            dayISO: day.toISOString(),
            done: isOccurrenceDone(r, day),
            skipped: isOccurrenceSkipped(r, day),
          });
        });
      } else if (r.scheduledDate) {
        const d = new Date(r.scheduledDate);
        if (d >= monthStart && d <= monthEnd) {
          occs.push({ r, id: r.id, dayISO: r.scheduledDate, done: r.status === 'completed', skipped: (r.status as any) === 'dismissed' });
        }
      }
    });
    const monthRituals = occs;
    const completed = occs.filter(o => o.done);
    const missed = occs.filter(o => !o.done && !o.skipped && new Date(o.dayISO) < new Date());

    const coreCategoryResults = coreCategories.map(catId => {
      const cat = categories.find(c => c.id === catId);
      const catRituals = monthRituals.filter(o => {
        const ids = o.r.categories && o.r.categories.length > 0 ? o.r.categories : (o.r.category ? [o.r.category] : []);
        return ids.includes(catId);
      });
      const catCompleted = catRituals.filter(o => o.done);
      return {
        categoryId: catId,
        categoryName: cat?.name || catId,
        completed: catCompleted.length > 0,
        ritualsCompleted: catCompleted.length,
        ritualsScheduled: catRituals.length,
      };
    });

    const prevSnapshots = monthlySnapshots.filter(s => s.month < monthStr);
    const streak = prevSnapshots.length > 0
      ? prevSnapshots.reduce((count, s) => {
          if (s.coreCategoryResults.every(c => c.completed)) return count + 1;
          return 0;
        }, 0)
      : 0;

    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];

    // Get intention for this month from monthlyIntentions
    const monthIntention = monthlyIntentions[monthStr] || { intention: '', release: '', ritualIntention: '', intentionSet: false, month: monthStr };

    const snapshot: MonthlySnapshot = {
      month: monthStr,
      label: `${monthNames[month]} ${year}`,
      intention: monthIntention.intention,
      release: monthIntention.release,
      ritualIntention: monthIntention.ritualIntention,
      reflection: '',
      intentionSet: monthIntention.intentionSet,
      coreCategoryResults,
      totalScheduled: monthRituals.length,
      totalCompleted: completed.length,
      totalMissed: missed.length,
      completionRate: monthRituals.length > 0 ? Math.round((completed.length / monthRituals.length) * 100) : 0,
      missedRituals: missed.map(o => ({ id: o.id, name: o.r.name, scheduledDate: o.dayISO, category: o.r.category || o.r.categories?.[0] || '' })),
      completedRituals: completed.map(o => ({ id: o.id, name: o.r.name, category: o.r.category || o.r.categories?.[0] || '', completedDate: o.dayISO })),
      monthlyStreakCount: streak,
      createdAt: new Date().toISOString(),
    };
    return snapshot;
  }, [rituals, categories, coreCategories, monthlySnapshots, monthlyIntentions]);

  const createMonthlySnapshot = useCallback((year: number, month: number) => {
    const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
    if (monthlySnapshots.some(s => s.month === monthStr)) return;
    const snapshot = buildMonthlySnapshot(year, month);
    setMonthlySnapshots(prev => prev.some(s => s.month === monthStr) ? prev : [snapshot, ...prev]);
  }, [monthlySnapshots, buildMonthlySnapshot]);

  useEffect(() => {
    if (!isLoaded || rituals.length === 0) return;
    // Archive every finished month that has scheduled rituals and no
    // snapshot yet, so months skipped while the app was closed still land
    // in the chronicle.
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthsWithRituals = new Set<string>();
    rituals.forEach(r => {
      if (!r.scheduledDate) return;
      const d = new Date(r.scheduledDate);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (m < currentMonthStr) monthsWithRituals.add(m);
    });
    const missing = [...monthsWithRituals]
      .filter(m => !monthlySnapshots.some(s => s.month === m))
      .sort();
    // A snapshot written mid-month (a reflection saved before the month
    // ended) has stale stats: rebuild it with the final numbers, keeping
    // the reflection.
    const monthEndOf = (m: string) => new Date(parseInt(m.slice(0, 4)), parseInt(m.slice(5)), 0, 23, 59, 59);
    const staleMonths = monthlySnapshots
      .filter(sn => sn.month < currentMonthStr && sn.createdAt && new Date(sn.createdAt) < monthEndOf(sn.month))
      .map(sn => sn.month);
    if (missing.length === 0 && staleMonths.length === 0) return;
    setMonthlySnapshots(prev => {
      const additions = missing
        .filter(m => !prev.some(s => s.month === m))
        .map(m => buildMonthlySnapshot(parseInt(m.slice(0, 4)), parseInt(m.slice(5)) - 1));
      const refreshed = prev.map(sn => {
        if (!staleMonths.includes(sn.month)) return sn;
        const rebuilt = buildMonthlySnapshot(parseInt(sn.month.slice(0, 4)), parseInt(sn.month.slice(5)) - 1);
        return { ...rebuilt, reflection: sn.reflection };
      });
      return additions.length ? [...additions, ...refreshed] : refreshed;
    });
  }, [isLoaded]);

  const monthlyStreak = monthlySnapshots.filter(s =>
    s.coreCategoryResults.every(c => c.completed)
  ).length;

  const addToPractice = (libraryId: string, overrides?: { scheduledDate?: string; schedule?: LibraryRitual['schedule']; consecutiveDays?: number; tangibleOutcome?: string; extraAsks?: string[]; intention?: string; scheduleDetail?: string }) => {
    const libRitual = libraryRituals.find(r => r.id === libraryId);
    if (!libRitual) return;
    // Handle both legacy (category) and new (categories) formats
    const categoryIds = libRitual.categories && libRitual.categories.length > 0 ? libRitual.categories : (libRitual.category ? [libRitual.category] : []);
    addRitual({
      name: libRitual.name,
      type: libRitual.type,
      categories: categoryIds,
      deities: libRitual.deities || [],
      description: libRitual.description,
      intention: overrides?.intention ?? libRitual.intention,
      tangibleOutcome: overrides?.tangibleOutcome ?? libRitual.tangibleOutcome,
      extraAsks: overrides?.extraAsks,
      ingredients: libRitual.ingredients,
      imageUrl: libRitual.imageUrl,
      referenceImages: libRitual.referenceImages,
      schedule: overrides?.schedule || libRitual.schedule,
      scheduleDetail: overrides?.scheduleDetail ?? libRitual.scheduleDetail,
      scheduledDate: overrides?.scheduledDate,
      consecutiveDays: overrides?.consecutiveDays,
      libraryId,
      status: 'scheduled',
    });
    // Increment timesPerformed on the library source
    setLibraryRituals(prev => prev.map(r => r.id === libraryId ? { ...r, timesPerformed: r.timesPerformed + 1 } : r));
  };

  const updateStatus = (ritualId: string, status: 'scheduled' | 'approaching' | 'completed' | 'overdue' | 'dismissed') => {
    // Route through updateRitual so recurring rituals treat completed /
    // dismissed as acting on the current occurrence.
    updateRitual(ritualId, { status: status as Ritual['status'] });
  };

  const saveReflection = useCallback((month: string, reflection: string) => {
    setMonthlySnapshots(prev => {
      // Check if snapshot exists for this month
      const exists = prev.some(s => s.month === month);
      if (exists) {
        // Update existing snapshot
        return prev.map(s => s.month === month ? { ...s, reflection } : s);
      } else {
        // Build the snapshot with the month's REAL stats; an all-zero stub
        // here used to block the month from ever being archived properly.
        const [year, monthNum] = month.split('-');
        const newSnapshot = { ...buildMonthlySnapshot(parseInt(year), parseInt(monthNum) - 1), reflection };
        return [newSnapshot, ...prev];
      }
    });
  }, [monthlyIntentions, buildMonthlySnapshot]);

  // New accounts start with three rituals (see services/starterRituals).
  // Never touches a practice that already has rituals.
  const seedStarterRituals = useCallback((availableCategoryIds: string[]) => {
    setRituals(prev => (prev.length > 0 ? prev : buildStarterRituals(availableCategoryIds)));
  }, []);

  const markOnboarded = useCallback(() => {
    setIsOnboarded(true);
    syncedSetItem(ONBOARDED_KEY, 'true');
  }, []);

  const clearAllData = async () => {
    await tombstoneAllLocal().catch(() => {});
    setRituals([]);
    setManifestations([]);
    setStandaloneEntries([]);
    setLibraryRituals([]);
    setJournalEntryTypes(DEFAULT_JOURNAL_TYPES);
    setMoods(DEFAULT_MOODS);
    setCoreCategoriesState([]);
    setMonthlySnapshots([]);
    setMonthlyIntentions({});
    setViewingMonth(getCurrentMonthStr());
    setCurrentMonthIntention({ intention: '', release: '', ritualIntention: '', intentionSet: false, month: '' });
    setIsOnboarded(false);
    setEssences([]);
    setCycles([]);
    setDeletedRituals([]);
    await clearRemotePracticeData();
    await AsyncStorage.multiRemove([STORAGE_KEY, MANIFESTATIONS_KEY, STANDALONE_KEY, NOTIF_IDS_KEY, LIBRARY_KEY, JOURNAL_TYPES_KEY, MOODS_KEY, CORE_CATEGORIES_KEY, SNAPSHOTS_KEY, MONTHLY_INTENTION_KEY, MONTHLY_INTENTIONS_KEY, VIEWING_MONTH_KEY, ONBOARDED_KEY, ESSENCES_KEY, CYCLES_KEY, DELETED_RITUALS_KEY, 'grimoire_spell_research']);
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  };

  // ── Context value: stable action identities + state-keyed memo ────────────
  // Every exported function is a fixed wrapper that calls the latest closure,
  // so the provider value (and any memoized consumer) only changes when state
  // actually changes, not on every provider render.
  const latestActions = {
    addRitual, updateRitual, insertRituals, deleteRitual, deleteFutureInSeries, deleteEntireSeries, stopSchedule,
    addJournalEntry, updateJournalEntry, deleteJournalEntry, updateStandaloneEntry,
    addManifestationResult, deleteManifestationResult, deleteManifestationRecord, updateManifestation, unspillManifestation, undoLastManifestationAction, getManifestations,
    addCategory, deleteCategory, addDeity, deleteDeity,
    addStandaloneEntry, deleteStandaloneEntry, updateStatus,
    addLibraryRitual, updateLibraryRitual, deleteLibraryRitual, addToPractice,
    addJournalEntryType, deleteJournalEntryType,
    addMood, deleteMood,
    setCoreCategories: updateCoreCategories,
    setIntentionForMonth, getIntentionForMonth, goToMonth, setViewingMonthDirect, setMonthlyIntention,
    saveReflection,
    markOnboarded, seedStarterRituals, rescheduleReminders: scheduleAllReminders,
    restoreDeletedRituals, purgeDeletedRitualBundle,
    clearAllData,
    setEssence: setEssenceFn, carryEssence, planCycleRituals,
    addCycleSign, deleteCycleSign, markHarvestDone, closeCycle,
    markAskCameToPass, markAskStirring, releaseAsk,
  };
  const actionsRef = useRef(latestActions);
  actionsRef.current = latestActions;
  const stableActionsRef = useRef<typeof latestActions | null>(null);
  if (!stableActionsRef.current) {
    const stable: any = {};
    (Object.keys(latestActions) as Array<keyof typeof latestActions>).forEach(k => {
      stable[k] = (...args: any[]) => (actionsRef.current[k] as any)(...args);
    });
    stableActionsRef.current = stable as typeof latestActions;
  }

  const contextValue = useMemo(() => ({
    rituals, libraryRituals, categories, categoryColors, deities, deityColors, manifestations, standaloneEntries, isLoaded,
    journalEntryTypes, moods, coreCategories,
    monthlySnapshots, monthlyIntentions, viewingMonth, currentMonthIntention: currentMonthIntentionLive, monthlyStreak,
    isOnboarded, deletedRituals,
    essences, activeEssence, cycles, currentCycle, cyclesClosedStreak,
    ...stableActionsRef.current!,
  }), [
    rituals, libraryRituals, categories, categoryColors, deities, deityColors, manifestations, standaloneEntries, isLoaded,
    journalEntryTypes, moods, coreCategories,
    monthlySnapshots, monthlyIntentions, viewingMonth, currentMonthIntention, monthlyStreak,
    isOnboarded, deletedRituals,
    essences, activeEssence, cycles, currentCycle, cyclesClosedStreak,
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
