import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useToday } from '../../hooks/useToday';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme, getCurrentMoonPhase } from '../../constants/theme';
import { getTodayPlanet, DAY_RULERS, getPlanetByKey } from '../../constants/planetaryData';
import Svg, { Path, Line, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import PlanetVisual from '../../components/PlanetVisual';
import { F, C, Cap, Spark, Moon, moonLight } from '../../components/rd';
import { getCurrentPlanetaryHour } from '../../services/planetaryHours';
import { getAstroDaysForMonth } from '../../services/lunarCycles';
import { nextFullMoon, nextNewMoon } from '../../utils/moonPhase';
import { useApp } from '../../contexts/AppContext';
import { useAlert } from '@/template';
import { getComputedStatus, getDaysUntil, getUniqueRitualCounts, Ritual } from '../../services/mockData';
import { isRecurring, calendarDaysBetween, isOccurrenceDone, isOccurrenceSkipped, dayKey as occKey, nextOpenDate } from '../../services/recurrence';
import SwipeableRow from '../../components/SwipeableRow';
import GradientScreen from '../../components/GradientScreen';
import ImageDisplay from '../../components/ImageDisplay';
import SimpleDatePicker from '../../components/SimpleDatePicker';
import { resolveCategoryColor, resolveCategory } from '../../utils/categoryHelpers';
import { formatDateWithShortDay, formatMonthShort, formatShortDate, formatMonthYear, formatDateShortFull, formatDateWithDayAndYear } from '../../utils/dateHelpers';
import { buildWeekViewCache, WeekViewCache, getCategoryColor, getManifestStatus, getDateMeta } from '../../utils/weekViewCache';

type TabMode = 'library' | 'practice' | 'manifestations';
type StatusFilter = 'all' | 'scheduled' | 'approaching' | 'completed' | 'overdue';
type TimelineView = 'week' | 'month';

const STATUS_CONFIG = {
  scheduled: { color: theme.accent, label: 'Scheduled', icon: 'event' as const },
  approaching: { color: theme.warning, label: 'Approaching', icon: 'notifications-active' as const },
  completed: { color: theme.success, label: 'Done', icon: 'check-circle' as const },
  overdue: { color: theme.error, label: 'Overdue', icon: 'error-outline' as const },
} as const;

const DAY_ABBRS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_PILL_WIDTH = 48;
const DAY_PILL_HEIGHT = 64;
const DAY_PILL_GAP = 6;

const scheduleLabels: Record<string, string> = {
  daily: 'Daily', weekly: 'Weekly', moon_phase: 'Moon Phase', as_needed: 'Specific Date', monthly: 'Monthly',
};

const MOON_PHASE_NAMES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
const MOON_PHASE_EMOJIS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];

function getScheduleLabel(schedule: string, scheduleDetail?: string): string {
  if (schedule === 'moon_phase' && scheduleDetail != null) {
    const idx = parseInt(scheduleDetail);
    if (!isNaN(idx) && idx >= 0 && idx < 8) return `${MOON_PHASE_EMOJIS[idx]} ${MOON_PHASE_NAMES[idx]}`;
  }
  return scheduleLabels[schedule] || schedule;
}

function getMoonPhaseDescription(phaseIndex: number): string {
  const descriptions = [
    'New beginnings & intentions',
    'Building momentum',
    'Taking action & clarity',
    'Refinement & growth',
    'Manifestation & release',
    'Gratitude & sharing',
    'Releasing & letting go',
    'Rest & surrender'
  ];
  return descriptions[phaseIndex] || 'Moon magic';
}

function getMonthDays(): Date[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: Date[] = [];
  for (let d = 1; d <= daysInMonth; d++) days.push(new Date(year, month, d));
  return days;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function getDaysLabel(days: number): string {
  if (days < -1) return `${Math.abs(days)}d late`;
  if (days === -1) return '1d late';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days}d`;
}

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // weeks start on Monday
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekDays(weekStart: Date): Date[] {
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    days.push(d);
  }
  return days;
}

function getCalendarGrid(year: number, month: number): (Date | null)[][] {
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDow = (firstDay.getDay() + 6) % 7; // Monday-first grid
  const grid: (Date | null)[][] = [];
  let week: (Date | null)[] = [];
  for (let i = 0; i < startDow; i++) week.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(new Date(year, month, d));
    if (week.length === 7) { grid.push(week); week = []; }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    grid.push(week);
  }
  return grid;
}

type RitualWithComputed = Ritual & { computedStatus: 'scheduled' | 'approaching' | 'completed' | 'overdue' };

function getStatusStyle(status: string) {
  switch (status) {
    case 'brewing':  return { bg: theme.primary + '18', border: theme.primary, color: theme.primary, label: '🙏 Asked' };
    case 'stirring': return { bg: theme.primary + '18', border: theme.primary, color: theme.primary, label: '🙏 Asked' };
    case 'spilled':  return { bg: theme.success + '18', border: theme.success, color: theme.success, label: '⭐ Granted' };
    default: return { bg: theme.surfaceLight, border: theme.border, color: theme.textMuted, label: status };
  }
}

export default function RitualsScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const router = useRouter();
  const params = useLocalSearchParams<{ focusDate?: string; tab?: string }>();
  const { rituals, libraryRituals, categories, categoryColors, manifestations, updateStatus, updateRitual, deleteRitual, deleteLibraryRitual, deleteFutureInSeries, deleteEntireSeries, stopSchedule, addJournalEntry, moods, addMood, deleteMood, deleteManifestationRecord, addManifestationResult, undoLastManifestationAction } = useApp();
  const { showAlert } = useAlert();

  const [tabMode, setTabModeState] = useState<TabMode>('library');
  const [tabModeLoaded, setTabModeLoaded] = useState(false);
  const [timelineView, setTimelineView] = useState<TimelineView>('week');
  const [activeFilter, setActiveFilter] = useState<StatusFilter>('all');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date());
  const [manifFilter, setManifFilter] = useState<'all' | 'brewing' | 'stirring' | 'spilled'>('all');

  // Load saved tab mode on mount
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem('grimoire_rituals_tab_mode');
        if (saved && ['library', 'practice', 'manifestations'].includes(saved)) {
          setTabModeState(saved as TabMode);
        }
      } catch {}
      setTabModeLoaded(true);
    })();
  }, []);

  // Wrapper for setTabMode that also persists to AsyncStorage
  const setTabMode = useCallback((mode: TabMode) => {
    setTabModeState(mode);
    AsyncStorage.setItem('grimoire_rituals_tab_mode', mode).catch(() => {});
  }, []);
  // Opened with ?tab=… (e.g. from the "It was granted" pop-up): jump to that tab.
  useEffect(() => {
    if (params.tab && ['library', 'practice', 'manifestations'].includes(params.tab)) setTabMode(params.tab as TabMode);
  }, [params.tab]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedCalDay, setSelectedCalDay] = useState<Date | null>(null);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const dateScrollRef = useRef<ScrollView>(null);

  const [libSearch, setLibSearch] = useState('');
  const [libCategory, setLibCategory] = useState<string>('all');
  const [showLibSearch, setShowLibSearch] = useState(false);
  const [practSearch, setPractSearch] = useState('');
  const [showPractSearch, setShowPractSearch] = useState(false);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [quickLogRitualId, setQuickLogRitualId] = useState<string | null>(null);
  const [quickLogMood, setQuickLogMood] = useState('');
  const [quickLogNotes, setQuickLogNotes] = useState('');
  const [quickLogDate, setQuickLogDate] = useState<Date>(new Date());
  const [showQuickDatePicker, setShowQuickDatePicker] = useState(false);
  const [isAddingMood, setIsAddingMood] = useState(false);
  const [newMoodText, setNewMoodText] = useState('');

  const today = useToday();
  const monthDays = useMemo(() => getMonthDays(), []);

  // Handle focusDate parameter from navigation
  useEffect(() => {
    if (params.focusDate) {
      try {
        const focusDate = new Date(params.focusDate);
        if (!isNaN(focusDate.getTime())) {
          setTabMode('practice');
          setTimelineView('week');
          setSelectedDay(focusDate);
          // Actually travel to the week and month that hold the date.
          const now = new Date();
          const ws = getWeekStart(now); ws.setHours(0, 0, 0, 0);
          const fs = getWeekStart(focusDate); fs.setHours(0, 0, 0, 0);
          setWeekOffset(Math.round((fs.getTime() - ws.getTime()) / (7 * 86400000)));
          setMonthOffset((focusDate.getFullYear() - now.getFullYear()) * 12 + (focusDate.getMonth() - now.getMonth()));
          setSelectedCalDay(focusDate);
        }
      } catch (error) {
        console.error('Error parsing focusDate:', error);
      }
    }
  }, [params.focusDate]);

  // Ensure data is fresh when tab regains focus
  // This fixes the issue where ritual status updates don't display after logging complete
  useFocusEffect(
    useCallback(() => {
      // Force re-evaluation of all computed statuses when tab regains focus
      // This ensures rituals are re-fetched from context with latest data
      // Even if this component wasn't unmounted, the context subscription is active
      // and any status updates that happened while we were off-screen will be reflected

      // If we were on practice tab and navigating back from a detail screen,
      // keep us on the practice tab (don't reset to library default)
      // unless we're returning to library-only flows
      return () => {
        // Cleanup on blur (optional - could be used to save state if needed)
      };
    }, [])
  );


  const ritualsWithComputed = useMemo(() => rituals.map(r => ({ ...r, computedStatus: getComputedStatus(r) })), [rituals, today]);
  const counts = useMemo(() => getUniqueRitualCounts(rituals), [rituals]);
  const loggedCompleteCount = useMemo(() => rituals.filter(r => r.status === 'completed' && r.timesPerformed > 0).length, [rituals]);

  const dayRitualMap = useMemo(() => {
    // Week and month views render from this map, so the category filter and
    // search apply here — otherwise the filter chips change nothing.
    // Recurring rituals are expanded over the visible range from their rule:
    // past occurrences come from what was actually done (completedDates),
    // today and future from the pattern.
    const q = practSearch.toLowerCase().trim();
    const map = new Map<string, RitualWithComputed[]>();

    // The range both views can show: the viewed week plus the viewed month.
    const weekStart = getWeekStart(today);
    weekStart.setDate(weekStart.getDate() + weekOffset * 7);
    const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 6);
    const viewedMonth = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const monthStart = viewedMonth;
    const monthEnd = new Date(viewedMonth.getFullYear(), viewedMonth.getMonth() + 1, 0);
    const rangeStart = weekStart < monthStart ? weekStart : monthStart;
    const rangeEnd = weekEnd > monthEnd ? weekEnd : monthEnd;
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

    const push = (r: RitualWithComputed, d: Date) => {
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    };

    ritualsWithComputed.forEach(r => {
      const categoryIds = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
      if (activeCategory !== 'all' && !categoryIds.includes(activeCategory)) return;
      if (q) {
        const cat = categories.find(c => c.id === categoryIds[0]);
        const hit = r.name.toLowerCase().includes(q) ||
          r.intention?.toLowerCase().includes(q) ||
          cat?.name.toLowerCase().includes(q);
        if (!hit) return;
      }
      if (isRecurring(r)) {
        // Only the occurrence the ritual is currently due on can be late: that
        // is the one every action (reschedule, mark done, let pass) acts on,
        // and the one Home and the ritual page show. Older misses have lapsed.
        const dueKey = r.scheduledDate ? occKey(new Date(r.scheduledDate)) : '';
        calendarDaysBetween(r, rangeStart, rangeEnd).forEach(day => {
          if (isOccurrenceSkipped(r, day)) return; // let pass = quiet
          const done = isOccurrenceDone(r, day);
          const diff = Math.round((day.getTime() - todayStart) / 86400000);
          const isDue = occKey(day) === dueKey;
          if (!done && diff < 0 && !isDue) return; // lapsed quietly
          const computedStatus: RitualWithComputed['computedStatus'] =
            done ? 'completed' : diff < 0 ? 'overdue' : diff <= 3 ? 'approaching' : 'scheduled';
          const at = new Date(day); at.setHours(12, 0, 0, 0);
          push({ ...r, scheduledDate: at.toISOString(), status: done ? 'completed' : 'scheduled', computedStatus }, day);
        });
        return;
      }
      // Undated "as needed" rituals surface under today, else they show nowhere.
      const asNeededToday = !r.scheduledDate && r.schedule === 'as_needed' && r.status !== 'completed';
      if (!r.scheduledDate && !asNeededToday) return;
      const d = r.scheduledDate ? new Date(r.scheduledDate) : new Date();
      push(r, d);
    });
    return map;
  }, [ritualsWithComputed, activeCategory, practSearch, categories, today, weekOffset, monthOffset]);

  const filteredLibrary = useMemo(() => {
    let list = libraryRituals;
    if (libSearch.trim()) {
      const q = libSearch.toLowerCase().trim();
      list = list.filter(r => {
        const categoryIds = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
        const primaryCategoryId = categoryIds[0];
        const cat = categories.find(c => c.id === primaryCategoryId);
        return r.name.toLowerCase().includes(q) ||
          r.intention?.toLowerCase().includes(q) ||
          cat?.name.toLowerCase().includes(q);
      });
    }
    if (libCategory !== 'all') {
      list = list.filter(r => {
        const categoryIds = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
        return categoryIds.includes(libCategory);
      });
    }
    return list;
  }, [libraryRituals, libSearch, libCategory, categories]);

  const libraryInPractice = useMemo(() => {
    const set = new Set<string>();
    rituals.forEach(r => { if (r.libraryId) set.add(r.libraryId); });
    return set;
  }, [rituals]);

  const currentWeekStart = useMemo(() => { const base = getWeekStart(today); base.setDate(base.getDate() + weekOffset * 7); return base; }, [today, weekOffset]);
  const weekDays = useMemo(() => getWeekDays(currentWeekStart), [currentWeekStart]);
  const weekRitualMap = useMemo(() => { const map = new Map<string, RitualWithComputed[]>(); weekDays.forEach(day => { const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`; map.set(key, dayRitualMap.get(key) || []); }); return map; }, [weekDays, dayRitualMap]);
  const weekStats = useMemo(() => { let total = 0; let completed = 0; weekDays.forEach(day => { const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`; (weekRitualMap.get(key) || []).forEach(r => { total++; if (r.computedStatus === 'completed') completed++; }); }); return { total, completed, pct: total > 0 ? Math.round((completed / total) * 100) : 0 }; }, [weekDays, weekRitualMap]);
  const weekLabel = useMemo(() => { const start = weekDays[0]; const end = weekDays[6]; if (start.getMonth() === end.getMonth()) return `${formatMonthShort(start)} ${start.getDate()}\u2013${end.getDate()}`; return `${formatShortDate(start)}\u2013${formatShortDate(end)}`; }, [weekDays]);

  // Pre-compute day info for week view to avoid recomputation during render
  const weekDayInfo = useMemo(() => {
    return weekDays.map(day => {
      const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
      const dayRituals = weekRitualMap.get(key) || [];
      const completed = dayRituals.filter(r => r.computedStatus === 'completed').length;
      return { day, key, dayRituals, completed, total: dayRituals.length };
    });
  }, [weekDays, weekRitualMap]);

  // Build metadata cache for O(1) lookups during render (eliminates expensive per-card computations)
  const weekViewCache = useMemo(() => {
    try {
      return buildWeekViewCache(rituals, categories, categoryColors, manifestations, today);
    } catch (e) {
      console.error('[weekViewCache] Build failed:', e);
      return buildWeekViewCache([], categories, categoryColors, [], today);
    }
  }, [rituals, categories, categoryColors, manifestations, today]);

  const calMonth = useMemo(() => { const d = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1); return { year: d.getFullYear(), month: d.getMonth() }; }, [today, monthOffset]);
  const calGrid = useMemo(() => getCalendarGrid(calMonth.year, calMonth.month), [calMonth]);
  const astroDays = useMemo(() => getAstroDaysForMonth(calMonth.year, calMonth.month), [calMonth]);
  const calLabel = useMemo(() => formatMonthYear(new Date(calMonth.year, calMonth.month, 1)), [calMonth]);
  const monthStats = useMemo(() => { let total = 0; let completed = 0; let overdue = 0; let approaching = 0; const dim = new Date(calMonth.year, calMonth.month + 1, 0).getDate(); for (let d = 1; d <= dim; d++) { const date = new Date(calMonth.year, calMonth.month, d); const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`; (dayRitualMap.get(key) || []).forEach(r => { total++; if (r.computedStatus === 'completed') completed++; if (r.computedStatus === 'overdue') overdue++; if (r.computedStatus === 'approaching') approaching++; }); } return { total, completed, overdue, approaching, pct: total > 0 ? Math.round((completed / total) * 100) : 0 }; }, [calMonth, dayRitualMap]);
  const selectedDayRituals = useMemo(() => { if (!selectedCalDay) return []; const key = `${selectedCalDay.getFullYear()}-${selectedCalDay.getMonth()}-${selectedCalDay.getDate()}`; return dayRitualMap.get(key) || []; }, [selectedCalDay, dayRitualMap]);

  const filtered = useMemo(() => {
    let list = ritualsWithComputed;
    if (selectedDay) {
      const isViewingToday = isSameDay(selectedDay, today);
      list = list.filter(r => {
        if (r.scheduledDate) return isSameDay(new Date(r.scheduledDate), selectedDay);
        // Show as_needed no-date active rituals when viewing today
        if (!r.scheduledDate && r.schedule === 'as_needed' && isViewingToday) {
          return r.status !== 'completed' && (r as any).status !== 'dismissed';
        }
        return false;
      });
    }
    if (activeFilter !== 'all') list = list.filter(r => r.computedStatus === activeFilter);
    if (activeCategory !== 'all') {
      list = list.filter(r => {
        const categoryIds = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
        return categoryIds.includes(activeCategory);
      });
    }
    if (practSearch.trim()) {
      const q = practSearch.toLowerCase().trim();
      list = list.filter(r => {
        const categoryIds = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
        const primaryCategoryId = categoryIds[0];
        const cat = categories.find(c => c.id === primaryCategoryId);
        return r.name.toLowerCase().includes(q) ||
          r.intention?.toLowerCase().includes(q) ||
          cat?.name.toLowerCase().includes(q);
      });
    }
    return list;
  }, [ritualsWithComputed, activeFilter, selectedDay, activeCategory, practSearch, today, categories]);
  const isFiltered = activeFilter !== 'all' || selectedDay !== null || activeCategory !== 'all' || practSearch.trim().length > 0;
  const sortedFiltered = useMemo(() => { const order: Record<string, number> = { overdue: 0, approaching: 1, scheduled: 2, completed: 3 }; return [...filtered].sort((a, b) => { const oa = order[a.computedStatus] ?? 2; const ob = order[b.computedStatus] ?? 2; if (oa !== ob) return oa - ob; const da = a.scheduledDate ? new Date(a.scheduledDate).getTime() : Infinity; const db = b.scheduledDate ? new Date(b.scheduledDate).getTime() : Infinity; return da - db; }); }, [filtered]);

  // Calculate days brewing for a manifestation
  const getDaysBrewing = (createdAt: string): number => {
    const created = new Date(createdAt);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - created.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const filteredManifestations = useMemo(() => manifestations.filter(m => { if (manifFilter === 'all') return true; if (manifFilter === 'brewing') return m.status === 'brewing' || m.status === 'stirring'; if (manifFilter === 'stirring') return m.status === 'stirring'; if (manifFilter === 'spilled') return m.status === 'spilled'; return true; }), [manifestations, manifFilter]);
  const ritualById = useMemo(() => { const map = new Map<string, Ritual>(); rituals.forEach(r => map.set(r.id, r)); return map; }, [rituals]);
  const pendingCount = manifestations.filter(m => m.status === 'brewing' || m.status === 'stirring').length;
  const manifestedCount = manifestations.filter(m => m.status === 'spilled').length;

  const toggleFilter = useCallback((status: StatusFilter) => { setActiveFilter(prev => prev === status ? 'all' : status); Haptics.selectionAsync(); }, []);
  const toggleDay = useCallback((day: Date) => { setSelectedDay(prev => prev && isSameDay(prev, day) ? null : day); Haptics.selectionAsync(); }, []);
  const openQuickLog = useCallback((ritualId: string) => { setQuickLogRitualId(ritualId); setQuickLogMood(''); setQuickLogNotes(''); setQuickLogDate(new Date()); setShowQuickLog(true); }, []);
  const handleComplete = useCallback((ritualId: string) => { openQuickLog(ritualId); }, [openQuickLog]);

  const handleDismiss = useCallback((ritual: RitualWithComputed) => {
    showAlert('Dismiss Ritual', 'Mark this ritual as dismissed? It will be removed from your overdue list.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Dismiss', style: 'destructive', onPress: () => { updateRitual(ritual.id, { status: 'dismissed' as any, scheduledDate: undefined }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } },
    ]);
  }, [updateRitual, showAlert]);

  const handleDeleteRitual = useCallback((ritual: RitualWithComputed) => {
    // Helper function to show history choice dialog
    const showHistoryChoice = (onDeleteInstance: () => void, onDeleteWithHistory: () => void) => {
      showAlert(
        'How to Delete?',
        'Keep your practice history and journal entries, or delete everything?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Keep History', style: 'default', onPress: () => { deleteRitual(ritual.id, false); onDeleteInstance(); } },
          { text: 'Delete All', style: 'destructive', onPress: () => { deleteRitual(ritual.id, true); onDeleteWithHistory(); } },
        ]
      );
    };

    const groupSize = ritual.groupId ? rituals.filter(r => r.groupId === ritual.groupId).length : 0;

    if (ritual.groupId && groupSize > 1) {
      // Handle consecutive day group deletion
      const buttons: any[] = [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `This Day Only`,
          onPress: () => {
            showHistoryChoice(
              () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); },
              () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); }
            );
          }
        },
      ];

      buttons.push({
        text: `Entire ${groupSize}-Day Streak`,
        style: 'destructive',
        onPress: () => {
          const groupRituals = rituals.filter(r => r.groupId === ritual.groupId);
          showAlert(
            'Delete Entire Streak?',
            `Delete all ${groupSize} rituals in this consecutive-day streak and their history?`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Keep History',
                onPress: () => {
                  groupRituals.forEach(r => deleteRitual(r.id, false));
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                }
              },
              {
                text: 'Delete All',
                style: 'destructive',
                onPress: () => {
                  groupRituals.forEach(r => deleteRitual(r.id, true));
                  // Explicitly delete all manifestations associated with this group
                  if (ritual.groupId) {
                    // Delete by group ID (new format)
                    const groupManif = manifestations.find(m => m.id === 'mf_group_' + ritual.groupId);
                    if (groupManif) deleteManifestationRecord(groupManif.id);
                    // Also delete any old-format manifestations for rituals in this group (backwards compatibility)
                    groupRituals.forEach(r => {
                      const oldManif = manifestations.find(m => m.id === 'mf_' + r.id);
                      if (oldManif) deleteManifestationRecord(oldManif.id);
                    });
                  }
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                }
              },
            ]
          );
        },
      });

      showAlert(
        'Delete Ritual',
        `This is part of a ${groupSize}-day streak. What would you like to delete?`,
        buttons
      );
    } else if (ritual.seriesId) {
      // A recurring ritual is one record with a rule, so the choices are about
      // the rule, not about clone instances.
      const buttons: any[] = [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Let This One Pass',
          onPress: () => {
            updateStatus(ritual.id, 'dismissed');
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
        {
          text: 'End the Schedule',
          onPress: () => {
            stopSchedule(ritual.seriesId!);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
        {
          text: 'Delete Ritual & History',
          style: 'destructive',
          onPress: () => {
            deleteEntireSeries(ritual.seriesId!);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ];
      showAlert('This Ritual Repeats', `${ritual.name} is ${getScheduleLabel(ritual.schedule, ritual.scheduleDetail).toLowerCase()}. What would you like to do?`, buttons);
    } else {
      showHistoryChoice(
        () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); },
        () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); }
      );
    }
  }, [rituals, deleteRitual, deleteEntireSeries, stopSchedule, updateStatus, showAlert]);

  // ─── Redesign helpers (phase 2) ────────────────────────────────────────────
  const catOf = (r: { categories?: string[]; category?: string }) => {
    const ids = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
    const id = ids[0];
    return { ids, id, cat: resolveCategory(id, categories), color: resolveCategoryColor(id, categoryColors, categories) };
  };

  // Next open date for each library spell, from its practice instances.
  const libraryNext = useMemo(() => {
    const map = new Map<string, { label: string; late: boolean }>();
    const best = new Map<string, number>();
    const byLib = new Map<string, Ritual[]>();
    rituals.forEach(r => {
      if (!r.libraryId || !r.scheduledDate) return;
      if (r.status === 'completed' || (r.status as string) === 'dismissed') return;
      if (!byLib.has(r.libraryId)) byLib.set(r.libraryId, []);
      byLib.get(r.libraryId)!.push(r);
    });
    byLib.forEach((list, id) => {
      const iso = nextOpenDate(list);
      if (iso) best.set(id, new Date(iso).getTime());
    });
    best.forEach((t, id) => {
      const days = getDaysUntil(new Date(t).toISOString());
      // The library is the reference book: it says when a spell is next
      // worked, never how late it is. Lateness lives on the Schedule.
      if (days < 0) map.set(id, { label: 'Due', late: false });
      else if (days === 0) map.set(id, { label: 'Today', late: false });
      else if (days === 1) map.set(id, { label: 'Tomorrow', late: false });
      else map.set(id, { label: `${MON_SHORT[new Date(t).getMonth()]} ${new Date(t).getDate()}`, late: false });
    });
    return map;
  }, [rituals]);

  const confirmDeleteSpell = (libR: typeof libraryRituals[0]) => {
    const practiceCount = rituals.filter(r => r.libraryId === libR.id).length;
    const message = practiceCount > 0
      ? `Delete "${libR.name}" from your library? You have ${practiceCount} active practice instance${practiceCount === 1 ? '' : 's'} that will be preserved with all their history intact.`
      : `Delete "${libR.name}" from your grimoire?`;
    showAlert('Delete Spell?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteLibraryRitual(libR.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } },
    ]);
  };

  const lateActions = (r: RitualWithComputed) => {
    showAlert(r.name, 'This ritual slipped past its night. What would you like to do?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reschedule', onPress: () => router.push(`/ritual/${r.id}?reschedule=1` as any) },
      { text: 'Mark done', onPress: () => handleComplete(r.id) },
      { text: 'Dismiss', style: 'destructive', onPress: () => handleDismiss(r) },
    ]);
  };

  // One ritual in the schedule (week list and month day list).
  const renderScheduleCard = (r: RitualWithComputed, onDay?: Date) => {
    const { color } = catOf(r);
    const day = onDay ?? (r.scheduledDate ? new Date(r.scheduledDate) : today);
    const isTodayCard = isSameDay(day, today);
    const status = r.computedStatus;
    const late = status === 'overdue';
    const done = status === 'completed';
    const sub = r.intention || r.tangibleOutcome;
    const groupMatch = r.groupId ? r.name.match(/— Day (\d+) of (\d+)/) : null;
    return (
      <SwipeableRow key={r.id} onDelete={() => handleDeleteRitual(r)} style={st.swipe} contentStyle={st.swipeContent}>
        <Pressable
          style={[st.sCard, isTodayCard && !done ? st.sCardToday : null, late ? st.sCardLate : null]}
          onPress={() => router.push(`/ritual/${r.id}`)}
        >
          <View style={[st.sBar, { backgroundColor: color }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[st.sName, done ? { color: C.textSoft } : null]} numberOfLines={1}>{r.name.replace(/\s*— Day \d+ of \d+/, '')}</Text>
            {sub ? <Text style={st.sSub} numberOfLines={1}>{sub}</Text> : null}
            {groupMatch ? <Text style={st.sMeta}>DAY {groupMatch[1]} OF {groupMatch[2]}</Text> : r.seriesId ? <Text style={st.sMeta}>{plainSchedule(r.schedule, r.scheduleDetail).toUpperCase()}</Text> : null}
          </View>
          {done ? (
            <View style={st.sDone}><Flame /><Text style={st.sDoneText}>done</Text></View>
          ) : late ? (
            <Pressable style={st.sLateBtn} hitSlop={8} onPress={(e) => { e.stopPropagation?.(); lateActions(r); }}>
              <Text style={st.sLateBtnText}>Reschedule</Text>
            </Pressable>
          ) : isTodayCard ? (
            <Pressable style={st.sCompleteBtn} hitSlop={8} onPress={(e) => { e.stopPropagation?.(); handleComplete(r.id); }}>
              <Text style={st.sCompleteBtnText}>Complete</Text>
            </Pressable>
          ) : (
            <Text style={st.sWhen}>{plainSchedule(r.schedule, r.scheduleDetail).toLowerCase()}</Text>
          )}
        </Pressable>
      </SwipeableRow>
    );
  };

  // ─── Header with text tabs ─────────────────────────────────────────────────
  const renderHeader = () => (
    <View style={st.header}>
      <View style={st.tabs}>
        {([{ key: 'library' as TabMode, label: 'Library' }, { key: 'practice' as TabMode, label: 'Schedule' }, { key: 'manifestations' as TabMode, label: 'Results' }]).map(tab => (
          <Pressable key={tab.key} hitSlop={8} onPress={() => { setTabMode(tab.key); if (tab.key === 'practice') setSelectedDay(new Date()); Haptics.selectionAsync(); }}>
            <Text style={[st.tab, tabMode === tab.key ? st.tabOn : null]}>{tab.label}</Text>
          </Pressable>
        ))}
      </View>
      {tabMode !== 'manifestations' ? (
        <View style={st.headerBtns}>
          <Pressable style={[st.circleBtn, (tabMode === 'practice' && showPractSearch) || (tabMode === 'library' && showLibSearch) ? st.circleBtnOn : null]} hitSlop={6} onPress={() => {
            if (tabMode === 'library') setShowLibSearch(v => !v);
            else setShowPractSearch(p => !p);
          }}>
            <MaterialIcons name="search" size={19} color={C.text} />
          </Pressable>
          <Pressable style={st.circleBtn} hitSlop={6} onPress={() => router.push(tabMode === 'library' ? '/add-library-ritual' : '/add-ritual')}>
            <MaterialIcons name="add" size={21} color={C.text} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const renderSearch = (value: string, onChange: (v: string) => void, onClose: () => void, placeholder: string) => (
    <View style={st.search}>
      <MaterialIcons name="search" size={17} color={C.textMuted} />
      <TextInput style={st.searchInput} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.placeholder} autoFocus />
      <Pressable onPress={onClose} hitSlop={8}><MaterialIcons name="close" size={16} color={C.textMuted} /></Pressable>
    </View>
  );

  // ─── Library ───────────────────────────────────────────────────────────────
  const renderLibraryTab = () => (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={st.pad}>
        <Cap style={{ marginTop: 26 }}>{countWord(libraryRituals.length)} {libraryRituals.length === 1 ? 'spell' : 'spells'}</Cap>
        <Text style={st.bigTitle}>Book of Shadows</Text>
      </View>
      {showLibSearch ? renderSearch(libSearch, setLibSearch, () => { setLibSearch(''); setShowLibSearch(false); }, 'Search your grimoire…') : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.catTabs} style={{ flexGrow: 0 }}>
        {[{ id: 'all', name: 'All' }, ...categories].map(c => {
          const on = libCategory === c.id;
          return (
            <Pressable key={c.id} hitSlop={6} onPress={() => { setLibCategory(on && c.id !== 'all' ? 'all' : c.id); Haptics.selectionAsync(); }}>
              <Text style={[st.catTab, on ? st.catTabOn : null]}>{c.name}</Text>
              {on ? <View style={st.catTabLine} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={st.pad}>
        {filteredLibrary.length === 0 ? (
          <View style={st.empty}>
            <Moon size={64} />
            <Text style={st.emptyTitle}>{libSearch.trim() || libCategory !== 'all' ? 'No spells found' : 'Your grimoire is empty'}</Text>
            <Text style={st.emptyText}>{libSearch.trim() || libCategory !== 'all' ? 'Try another word or another path.' : 'Write down your first spell and it will live here.'}</Text>
            {!libSearch.trim() && libCategory === 'all' ? (
              <Pressable style={st.primaryBtn} onPress={() => router.push('/add-library-ritual')}><Text style={st.primaryBtnText}>Add a spell</Text></Pressable>
            ) : null}
          </View>
        ) : filteredLibrary.map((libR, i) => {
          const { color } = catOf(libR);
          const next = libraryNext.get(libR.id);
          return (
            <SwipeableRow key={libR.id} onDelete={() => confirmDeleteSpell(libR)} style={st.swipeFlat} contentStyle={st.swipeContent}>
              <Pressable style={[st.libRow, i === 0 ? { borderTopWidth: 0 } : null]} onPress={() => router.push(`/library-ritual/${libR.id}`)}>
                <View style={[st.libDot, { backgroundColor: color, shadowColor: color }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.libName} numberOfLines={1}>{libR.name}</Text>
                  {libR.intention ? <Text style={st.libSub} numberOfLines={1}>{libR.intention}</Text> : null}
                </View>
                {libR.imageUrl ? <View style={{ marginRight: 4 }}><ImageDisplay imageUri={libR.imageUrl} size={34} /></View> : null}
                <View style={st.libRight}>
                  {libR.timesPerformed > 0 ? <Text style={st.libCount}>×{libR.timesPerformed}</Text> : null}
                  {next ? <Text style={st.libNext}>{next.label}</Text> : null}
                </View>
              </Pressable>
            </SwipeableRow>
          );
        })}
      </View>
    </ScrollView>
  );

  // ─── Schedule ──────────────────────────────────────────────────────────────
  const renderScheduleTop = () => {
    const isWeek = timelineView === 'week';
    const anchor = isWeek ? weekDays[3] : new Date(calMonth.year, calMonth.month, 15);
    const eyebrow = isWeek
      ? (weekDays[0].getMonth() === weekDays[6].getMonth()
        ? `${MON_SHORT[weekDays[0].getMonth()]} ${weekDays[0].getDate()} – ${weekDays[6].getDate()}`
        : `${MON_SHORT[weekDays[0].getMonth()]} ${weekDays[0].getDate()} – ${MON_SHORT[weekDays[6].getMonth()]} ${weekDays[6].getDate()}`)
      : `${monthStats.total} ritual${monthStats.total === 1 ? '' : 's'} · ${monthStats.completed} done`;
    const title = MONTHS_FULL[anchor.getMonth()] + (anchor.getFullYear() !== today.getFullYear() ? ` ${anchor.getFullYear()}` : '');
    const activeCat = activeCategory !== 'all' ? categories.find(c => c.id === activeCategory) : null;
    return (
      <View style={st.pad}>
        <View style={st.schedTopRow}>
          <Cap>{eyebrow}</Cap>
          <View style={{ flex: 1 }} />
          <View style={st.toggle}>
            {([{ key: 'week' as TimelineView, label: 'Week' }, { key: 'month' as TimelineView, label: 'Month' }]).map(t => (
              <Pressable key={t.key} style={[st.toggleBtn, timelineView === t.key ? st.toggleBtnOn : null]} onPress={() => { setTimelineView(t.key); Haptics.selectionAsync(); }}>
                <Text style={[st.toggleText, timelineView === t.key ? st.toggleTextOn : null]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={[st.circleBtnSm, activeCat ? st.circleBtnOn : null]} onPress={() => setShowCategorySheet(true)} hitSlop={6}>
            <MaterialIcons name="filter-list" size={17} color={activeCat ? C.gold : C.text} />
          </Pressable>
        </View>
        <Text style={st.monthTitle} numberOfLines={1}>{title}</Text>
        {activeCat ? (
          <Pressable style={st.filterNote} onPress={() => { setActiveCategory('all'); Haptics.selectionAsync(); }}>
            <Text style={st.filterNoteText}>Showing {activeCat.name} only · </Text><Text style={[st.filterNoteText, { color: C.gold }]}>show all</Text>
          </Pressable>
        ) : null}
        {showPractSearch ? <View style={{ marginTop: 12, marginHorizontal: -20 }}>{renderSearch(practSearch, setPractSearch, () => { setPractSearch(''); setShowPractSearch(false); }, 'Search your rituals…')}</View> : null}
        <View style={st.navRow}>
          <Pressable hitSlop={12} onPress={() => { if (isWeek) setWeekOffset(w => w - 1); else { setMonthOffset(m => m - 1); setSelectedCalDay(null); } }}>
            <MaterialIcons name="chevron-left" size={22} color={C.textSoft} />
          </Pressable>
          <Pressable style={{ flex: 1 }} disabled={isWeek ? weekOffset === 0 : monthOffset === 0} onPress={() => { if (isWeek) setWeekOffset(0); else { setMonthOffset(0); setSelectedCalDay(null); } }}>
            <Text style={st.navText} numberOfLines={1} adjustsFontSizeToFit>{isWeek ? weekMoonSentence(weekDays) : monthMoonSentence(calMonth.year, calMonth.month)}</Text>
            {(isWeek ? weekOffset : monthOffset) !== 0 ? <Text style={st.navBack}>{isWeek ? 'back to this week' : 'back to this month'}</Text> : null}
          </Pressable>
          <Pressable hitSlop={12} onPress={() => { if (isWeek) setWeekOffset(w => w + 1); else { setMonthOffset(m => m + 1); setSelectedCalDay(null); } }}>
            <MaterialIcons name="chevron-right" size={22} color={C.textSoft} />
          </Pressable>
        </View>
      </View>
    );
  };

  const renderWeekView = () => (
    <View style={st.pad}>
      {weekDayInfo.map(info => {
        const d = info.day;
        const isT = isSameDay(d, today);
        const past = d < today && !isT;
        const planet = getPlanetByKey(DAY_RULERS[d.getDay()]);
        const noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21);
        return (
          <View key={info.key} style={st.dayBlock}>
            <View style={st.dayHead}>
              <Text style={[st.dayNum, isT ? { color: C.gold } : null]}>{d.getDate()}</Text>
              <Text style={[st.dayName, isT ? { color: C.gold } : null]}>{WEEKDAY_SHORT[d.getDay()]}{isT ? ' · TODAY' : ''}</Text>
              <View style={st.dayRule} />
              <PlanetVisual planetKey={planet.key} size={13} showGlow={false} />
              <Text style={st.dayPlanet}>{planet.name}</Text>
              <Moon size={15} date={noon} />
            </View>
            {info.total > 0
              ? info.dayRituals.map(r => renderScheduleCard(r, d))
              : <Text style={st.dayEmpty}>{past ? 'A quiet night' : 'Nothing scheduled. A free night for the moon'}</Text>}
          </View>
        );
      })}
      <View style={st.legend}>
        <View style={st.legendItem}><Flame /><Text style={st.legendText}>Done</Text></View>
        <View style={st.legendItem}><View style={[st.legendRing, { borderColor: C.lavender }]} /><Text style={st.legendText}>Today</Text></View>
        <View style={st.legendItem}><View style={[st.legendRing, { borderColor: C.rose }]} /><Text style={st.legendText}>Late</Text></View>
        <View style={st.legendItem}><View style={[st.legendDot, { backgroundColor: C.textMuted }]} /><Text style={st.legendText}>Ahead</Text></View>
      </View>
      {weekStats.total > 0 ? <Text style={st.weekFoot}>{weekStats.completed} of {weekStats.total} woven this week</Text> : null}
    </View>
  );

  const renderMonthView = () => {
    // Content is capped at 600px on desktop (+html.tsx), so the grid must
    // size against the capped column, not the full window.
    const cellW = Math.floor((Math.min(windowWidth, 600) - 32) / 7);
    const focus = selectedCalDay ?? (monthOffset === 0 ? today : null);
    const focusKey = focus ? `${focus.getFullYear()}-${focus.getMonth()}-${focus.getDate()}` : '';
    const focusRituals = focus ? (dayRitualMap.get(focusKey) || []) : [];
    const focusPlanet = focus ? getPlanetByKey(DAY_RULERS[focus.getDay()]) : null;
    const focusAstro = focus ? astroDays.get(focusKey) : undefined;
    return (
      <View>
        <View style={st.calHead}>
          {WEEK_LETTERS.map((l, i) => <Text key={i} style={[st.calHeadText, { width: cellW }]}>{l}</Text>)}
        </View>
        {calGrid.map((week, wi) => (
          <View key={wi} style={st.calRow}>
            {week.map((day, di) => {
              if (!day) return <View key={di} style={{ width: cellW }} />;
              const k = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
              const list = dayRitualMap.get(k) || [];
              const isT = isSameDay(day, today);
              const sel = focus ? isSameDay(day, focus) : false;
              const late = list.some(r => r.computedStatus === 'overdue');
              const dot = list.length === 0 ? null
                : late ? C.rose
                : list.every(r => r.computedStatus === 'completed') ? C.done
                : isT ? C.gold : C.lavender;
              return (
                <Pressable key={di} style={[st.calCell, { width: cellW }]} onPress={() => { setSelectedCalDay(prev => prev && isSameDay(prev, day) ? null : day); Haptics.selectionAsync(); }}>
                  <View style={[st.calInner, isT ? st.calToday : sel ? st.calSel : late ? st.calLate : null]}>
                    <Text style={[st.calNum, list.length > 0 ? { color: C.textStrong } : null, isT ? { color: C.gold } : null]}>{day.getDate()}</Text>
                    <Moon size={15} date={new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21)} />
                    <View style={[st.calDot, dot ? { backgroundColor: dot } : null]} />
                  </View>
                  {astroDays.has(k) ? <Text style={st.calGlyph}>{astroDays.get(k)!.glyph}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={st.legend}>
          {[{ c: C.done, l: 'Done' }, { c: C.gold, l: 'Today' }, { c: C.lavender, l: 'Ahead' }, { c: C.rose, l: 'Late' }].map(x => (
            <View key={x.l} style={st.legendItem}><View style={[st.legendDot, { backgroundColor: x.c }]} /><Text style={st.legendText}>{x.l}</Text></View>
          ))}
        </View>
        {focus && focusPlanet ? (
          <View style={[st.pad, { marginTop: 18 }]}>
            <View style={st.ornRow}>
              <Spark />
              <Text style={st.ornText}>{WEEKDAY_FULL[focus.getDay()].toUpperCase()} {focus.getDate()} · DAY OF {focusPlanet.name.toUpperCase()}</Text>
              <View style={st.ornLine} />
            </View>
            <View style={st.focusNote}>
              <PlanetVisual planetKey={focusPlanet.key} size={38} />
              <Text style={st.focusText}>A {phaseName(new Date(focus.getFullYear(), focus.getMonth(), focus.getDate(), 21)).toLowerCase()} under {focusPlanet.name}: {firstSentence(focusPlanet.energy)}</Text>
            </View>
            {focusAstro ? <Text style={st.astroNote}>{focusAstro.glyph}  {focusAstro.name} · {focusAstro.energy}</Text> : null}
            {focusRituals.length > 0
              ? focusRituals.map(r => renderScheduleCard(r, focus))
              : <Text style={st.dayEmpty}>{focus < today && !isSameDay(focus, today) ? 'A quiet night' : 'Nothing scheduled. A free night for the moon'}</Text>}
          </View>
        ) : (
          <Text style={[st.dayEmpty, { textAlign: 'center', marginTop: 18 }]}>Tap a night to see what it holds</Text>
        )}
      </View>
    );
  };

  // ─── Results (C · moonline) ────────────────────────────────────────────────
  const askActions = (m: typeof manifestations[0]) => {
    const buttons: any[] = [{ text: 'Cancel', style: 'cancel' }];
    if (m.status !== 'spilled') {
      buttons.push({ text: 'Log a sign', onPress: () => router.push({ pathname: '/add-manifestation', params: { ritualId: m.ritualId, manifestationId: m.id } }) });
      buttons.push({ text: 'It came to pass', onPress: () => { addManifestationResult(m.ritualId, 'Granted', new Date().toISOString(), 'manifested', undefined, undefined, m.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } });
    }
    if (m.status === 'stirring' || m.status === 'spilled') {
      buttons.push({ text: 'Undo last', onPress: () => { undoLastManifestationAction(m.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } });
    }
    showAlert(m.intention || m.ritualName, undefined, buttons);
  };

  const confirmDeleteAsk = (m: typeof manifestations[0]) => {
    showAlert('Delete this?', `Delete "${m.intention || m.ritualName}" and its recorded signs? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteManifestationRecord(m.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } },
    ]);
  };

  const renderResults = () => {
    const total = manifestations.length;
    const nowPhase = phaseName(today).toLowerCase();
    const moonWord = nowPhase.startsWith('wax') ? 'waxing' : nowPhase.startsWith('wan') ? 'waning' : nowPhase.includes('full') ? 'full' : nowPhase.includes('new') ? 'new' : nowPhase;
    const usedSigns = Array.from(new Set(filteredManifestations.flatMap(m => m.results.filter(r => r.type === 'sign').map(r => r.signType || 'symbol'))));
    return (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false}>
        <View style={st.pad}>
          <Cap style={{ marginTop: 36, color: C.goldDeep }}>Asked & answered</Cap>
          <View style={st.fracRow}>
            <Text style={st.fracBig}>{manifestedCount}</Text>
            <Text style={st.fracSlash}>/</Text>
            <Text style={[st.fracBig, { color: C.lavender }]}>{total}</Text>
          </View>
          <Text style={st.resLine}>
            {total === 0 ? 'nothing asked yet.\nName an ask in a ritual'
              : pendingCount === 0 ? `everything asked has\ncome to pass`
              : `${countWord(pendingCount).toLowerCase()} still unfolding\nunder a ${moonWord} moon`}
          </Text>
          <View style={st.chips}>
            {([{ key: 'all' as const, label: `All · ${total}` }, { key: 'brewing' as const, label: `Unfolding · ${pendingCount}` }, { key: 'spilled' as const, label: `Answered · ${manifestedCount}` }]).map(f => (
              <Pressable key={f.key} style={[st.chip, manifFilter === f.key ? st.chipOn : null]} onPress={() => { setManifFilter(f.key); Haptics.selectionAsync(); }}>
                <Text style={[st.chipText, manifFilter === f.key ? st.chipTextOn : null]}>{f.label}</Text>
              </Pressable>
            ))}
          </View>

          {filteredManifestations.length === 0 ? (
            <View style={[st.empty, { paddingTop: 30 }]}>
              <Text style={st.emptyTitle}>{manifFilter === 'spilled' ? 'Nothing has come to pass yet' : manifFilter === 'brewing' ? 'Nothing unfolding' : 'Nothing asked yet'}</Text>
              <Text style={st.emptyText}>
                {manifFilter === 'spilled' ? 'When something you asked for arrives, it rests here.'
                  : 'Name what you are asking for when you create a ritual, and its path will show here.'}
              </Text>
            </View>
          ) : filteredManifestations.map(m => {
            const src = ritualById.get(m.ritualId);
            const color = catOf(src ?? m).color;
            const signs = m.results.filter(r => r.type === 'sign');
            const granted = m.status === 'spilled';
            const passedAt = m.cameToPassAt || [...m.results].reverse().find(r => r.type === 'manifested')?.date;
            return (
              <SwipeableRow key={m.id} onDelete={() => confirmDeleteAsk(m)} style={st.swipeFlat} contentStyle={st.swipeContent}>
                <Pressable style={granted ? st.grantedCard : st.askRow} onPress={() => router.push(`/manifestation/${m.id}`)}>
                  <View style={st.askTop}>
                    <View style={[st.askDot, { backgroundColor: color }]} />
                    <Text style={st.askRitual} numberOfLines={1}>{m.ritualName}</Text>
                    <Pressable hitSlop={10} onPress={(e) => { e.stopPropagation?.(); askActions(m); }}>
                      <MaterialIcons name="more-horiz" size={18} color={C.textMuted} />
                    </Pressable>
                  </View>
                  <Text style={[st.askTitle, granted ? { fontFamily: F.displayItalic } : null]}>{m.intention || m.ritualName}</Text>
                  <MoonLine start={new Date(m.createdAt)} end={granted && passedAt ? new Date(passedAt) : today} signs={signs} granted={granted} />
                  <View style={st.askFoot}>
                    <Text style={st.askFootText}>asked {shortDate(m.createdAt)}</Text>
                    {granted
                      ? <Text style={[st.askFootText, { color: C.gold }]}>came to pass {passedAt ? shortDate(passedAt) : ''}</Text>
                      : signs.length > 0
                        ? <Text style={st.askFootText}>{signs.length} sign{signs.length === 1 ? '' : 's'} so far</Text>
                        : <Text style={[st.askFootText, { fontFamily: F.displayItalic, fontSize: 14 }]}>the veil is still</Text>}
                    {!granted ? <Text style={st.askFootText}>tonight</Text> : <View />}
                  </View>
                  {!granted ? (
                    <View style={st.askActRow}>
                      <Pressable style={st.askActBtn} hitSlop={6} onPress={(e) => { e.stopPropagation?.(); router.push({ pathname: '/add-manifestation', params: { ritualId: m.ritualId, manifestationId: m.id } }); }}>
                        <Text style={st.askActText}>Log a sign</Text>
                      </Pressable>
                      <Pressable style={[st.askActBtn, st.askActBtnGold]} hitSlop={6} onPress={(e) => { e.stopPropagation?.(); addManifestationResult(m.ritualId, 'Granted', new Date().toISOString(), 'manifested', undefined, undefined, m.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}>
                        <Text style={[st.askActText, { color: C.gold }]}>It came to pass</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </Pressable>
              </SwipeableRow>
            );
          })}

          {usedSigns.length > 0 ? (
            <View style={[st.legend, { marginTop: 10 }]}>
              {usedSigns.slice(0, 4).map(s => (
                <View key={s} style={st.legendItem}><SignGlyph type={s} size={16} /><Text style={st.legendText}>{SIGN_LABEL[s] || s}</Text></View>
              ))}
            </View>
          ) : null}
          {filteredManifestations.length > 0 ? <Text style={st.hint}>Swipe an ask to delete it. Tap ··· to undo a step.</Text> : null}
        </View>
      </ScrollView>
    );
  };


  const renderCategorySheet = () => (
    <Modal visible={showCategorySheet} transparent animationType="slide" onRequestClose={() => setShowCategorySheet(false)}>
      <Pressable style={styles.sheetOverlay} onPress={() => setShowCategorySheet(false)}>
        <Pressable style={styles.sheetContainer} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Filter by Category</Text>
          <View style={styles.sheetChips}>
            <Pressable style={[styles.sheetChip, activeCategory === 'all' && styles.sheetChipActive]} onPress={() => { setActiveCategory('all'); setShowCategorySheet(false); Haptics.selectionAsync(); }}><Text style={[styles.sheetChipText, activeCategory === 'all' && styles.sheetChipTextActive]}>All Categories</Text></Pressable>
            {categories.map(cat => { const catColor = categoryColors[cat.id] || theme.accent; const isActive = activeCategory === cat.id; const count = ritualsWithComputed.filter(r => { const categoryIds = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []); return categoryIds.includes(cat.id); }).length; return (
              <Pressable key={cat.id} style={[styles.sheetChip, isActive && { backgroundColor: catColor, borderColor: catColor }]} onPress={() => { setActiveCategory(isActive ? 'all' : cat.id); setShowCategorySheet(false); Haptics.selectionAsync(); }}><MaterialIcons name={cat.icon as keyof typeof MaterialIcons.glyphMap} size={16} color={isActive ? '#FFF' : catColor} /><Text style={[styles.sheetChipText, isActive && styles.sheetChipTextActive]}>{cat.name}</Text><Text style={[styles.sheetChipCount, isActive && { color: '#FFF' }]}>{count}</Text></Pressable>
            ); })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  return (
    <GradientScreen>
      {tabMode === 'manifestations' ? (
        // Behind the whole screen, so its glow fades out instead of being cut by the scroll area
        <View style={st.resHero} pointerEvents="none">
          <Moon size={250} hero date={today} />
        </View>
      ) : null}
      {renderHeader()}
      {tabMode === 'library' ? renderLibraryTab() : tabMode === 'practice' ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {renderScheduleTop()}
          {timelineView === 'week' ? renderWeekView() : renderMonthView()}
        </ScrollView>
      ) : renderResults()}

      {renderCategorySheet()}


      {/* ═══ QUICK LOG BOTTOM SHEET ═══ */}
      <Modal visible={showQuickLog} transparent animationType="slide" onRequestClose={() => { setShowQuickLog(false); setShowQuickDatePicker(false); }}>
        <Pressable style={styles.qlOverlay} onPress={() => { if (!showQuickDatePicker) setShowQuickLog(false); }}>
          <Pressable style={styles.qlSheet} onPress={() => {}}>
            {showQuickDatePicker ? (
              // Date Picker Overlay (inside the quick log modal)
              <Pressable style={styles.qlDatePickerOverlay} onPress={() => setShowQuickDatePicker(false)}>
                <Pressable style={styles.qlDateModal} onPress={(e) => e.stopPropagation()}>
                  <View style={styles.qlDateModalHeader}><Text style={styles.qlDateModalTitle}>Date Completed</Text><Pressable onPress={() => setShowQuickDatePicker(false)} style={styles.qlDateModalClose}><MaterialIcons name="close" size={22} color={theme.textPrimary} /></Pressable></View>
                  <SimpleDatePicker
                    selectedDate={quickLogDate}
                    onSelectDate={(date) => {
                      setQuickLogDate(date);
                      setShowQuickDatePicker(false);
                      Haptics.selectionAsync();
                    }}
                  />
                </Pressable>
              </Pressable>
            ) : (
              <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={styles.qlHandle} />
                {(() => {
                  const qlRitual = rituals.find(r => r.id === quickLogRitualId);
                  const moonPhase = getCurrentMoonPhase();
                  const todayPlanet = getTodayPlanet();
                  const currentHour = getCurrentPlanetaryHour();
                  const qlCanSave = quickLogMood.length > 0;
                  return (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
                      <Text style={styles.qlRitualName}>{qlRitual?.name || 'Ritual'}</Text>
                      {qlRitual?.imageUrl ? (
                        <View style={{ marginBottom: 16, alignItems: 'center' }}>
                          <ImageDisplay imageUri={qlRitual.imageUrl} size={120} />
                        </View>
                      ) : null}
                      <View style={styles.qlCosmicCard}>
                        <View style={styles.qlCosmicRow}><Text style={styles.qlCosmicEmoji}>{moonPhase.icon}</Text><View style={{ flex: 1 }}><Text style={styles.qlCosmicLabel}>{moonPhase.name}</Text><Text style={styles.qlCosmicSub}>{moonPhase.energy}</Text></View></View>
                        <View style={styles.qlCosmicDivider} />
                        <View style={styles.qlCosmicRow}><Text style={styles.qlCosmicEmoji}>{todayPlanet.emoji}</Text><View style={{ flex: 1 }}><Text style={styles.qlCosmicLabel}>Day of {todayPlanet.name}</Text><Text style={styles.qlCosmicSub}>{todayPlanet.bestWorkings[0]}</Text></View></View>
                        {currentHour ? <><View style={styles.qlCosmicDivider} /><View style={styles.qlCosmicRow}><Text style={styles.qlCosmicEmoji}>{currentHour.planet.emoji}</Text><View style={{ flex: 1 }}><Text style={styles.qlCosmicLabel}>Hour of {currentHour.planet.name}</Text><Text style={styles.qlCosmicSub}>{currentHour.planet.bestWorkings[0]}</Text></View></View></> : null}
                      </View>
                      <Text style={styles.qlLabel}>Date Completed</Text>
                      <Pressable style={styles.qlDateField} onPress={() => setShowQuickDatePicker(true)}><MaterialIcons name="event-available" size={18} color={theme.primary} /><Text style={styles.qlDateText}>{formatDateWithDayAndYear(quickLogDate)}</Text><MaterialIcons name="edit-calendar" size={16} color={theme.textMuted} /></Pressable>
                      <Text style={styles.qlDateHint}>Defaults to today \u2014 change if logging a past practice</Text>
                      <Text style={styles.qlLabel}>How did it feel? *</Text>
                      <View style={styles.qlMoodGrid}>{moods.map(m => <Pressable key={m} style={[styles.qlMoodChip, quickLogMood === m && styles.qlMoodChipActive]} onPress={() => { setQuickLogMood(m); Haptics.selectionAsync(); }} onLongPress={() => { showAlert('Delete Mood?', `Remove "${m}" from your mood options?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { deleteMood(m); if (quickLogMood === m) setQuickLogMood(''); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } }]); }} delayLongPress={500}><Text style={[styles.qlMoodChipText, quickLogMood === m && styles.qlMoodChipTextActive]}>{m}</Text></Pressable>)}{isAddingMood ? <View style={styles.qlMoodAddInline}><TextInput style={styles.qlMoodAddInput} value={newMoodText} onChangeText={setNewMoodText} placeholder="New mood..." placeholderTextColor={theme.textMuted} autoFocus onSubmitEditing={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} returnKeyType="done" /><Pressable onPress={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} hitSlop={8}><MaterialIcons name="check" size={18} color={theme.success} /></Pressable><Pressable onPress={() => { setIsAddingMood(false); setNewMoodText(''); }} hitSlop={8}><MaterialIcons name="close" size={18} color={theme.textMuted} /></Pressable></View> : <Pressable style={styles.qlMoodAddChip} onPress={() => { setIsAddingMood(true); Haptics.selectionAsync(); }}><MaterialIcons name="add" size={14} color={theme.accent} /><Text style={styles.qlMoodAddChipText}>Add</Text></Pressable>}</View>
                      <Text style={styles.qlLabel}>Notes</Text>
                      <TextInput style={styles.qlNotesInput} value={quickLogNotes} onChangeText={setQuickLogNotes} placeholder="What happened? Any signs or observations..." placeholderTextColor={theme.textMuted} multiline textAlignVertical="top" />
                      <Pressable style={[styles.qlSaveBtn, !qlCanSave && styles.qlSaveBtnDisabled]} disabled={!qlCanSave} onPress={() => { if (!qlCanSave || !quickLogRitualId) return; addJournalEntry(quickLogRitualId, { date: quickLogDate.toISOString(), notes: quickLogNotes.trim(), mood: quickLogMood }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); setShowQuickLog(false); }}><Text style={[styles.qlSaveBtnText, !qlCanSave && styles.qlSaveBtnTextDisabled]}>Mark Complete</Text></Pressable>
                    </ScrollView>
                  );
                })()}
              </KeyboardAvoidingView>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </GradientScreen>
  );
}

// ─── Redesign (phase 2) — module helpers ────────────────────────────────────
const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEKDAY_FULL = DAY_FULL;
const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const FULL_MOON_NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Harvest', "Hunter's", 'Beaver', 'Cold'];
const NUM_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
const countWord = (n: number) => (n >= 0 && n <= 20 ? NUM_WORDS[n] : String(n));
const ordinal = (n: number) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const shortDate = (iso: string) => { const d = new Date(iso); return `${MON_SHORT[d.getMonth()]} ${d.getDate()}`; };
const firstSentence = (s: string) => { const f = (s.split('. ')[0] || s).replace(/\.$/, ''); return f.charAt(0).toLowerCase() + f.slice(1) + '.'; };
const plainSchedule = (schedule: string, detail?: string) => getScheduleLabel(schedule, detail).replace(/^[^\p{L}]+/u, '');

function phaseName(date: Date): string {
  const { frac, waxing } = moonLight(date);
  if (frac <= 0.03) return 'New moon';
  if (frac >= 0.97) return 'Full moon';
  if (Math.abs(frac - 0.5) < 0.08) return waxing ? 'First quarter' : 'Last quarter';
  return `${waxing ? 'Waxing' : 'Waning'} ${frac < 0.5 ? 'crescent' : 'gibbous'}`;
}

function weekMoonSentence(days: Date[]): string {
  const mid = new Date(days[3].getFullYear(), days[3].getMonth(), days[3].getDate(), 21);
  const weekStart = new Date(days[0].getFullYear(), days[0].getMonth(), days[0].getDate());
  const inWeek = (d: Date) => d >= weekStart && d < new Date(days[6].getFullYear(), days[6].getMonth(), days[6].getDate() + 1);
  // True astronomical instants, read as local dates.
  const fullAt = nextFullMoon(new Date(weekStart.getTime() - 1000));
  const newAt = nextNewMoon(new Date(weekStart.getTime() - 1000));
  const fullName = `the ${FULL_MOON_NAMES[fullAt.getMonth()]} Moon`;
  if (inWeek(fullAt)) return `${fullName} rises ${WEEKDAY_FULL[fullAt.getDay()]}`;
  if (inWeek(newAt)) return `A new moon ${WEEKDAY_FULL[newAt.getDay()]}: seeds go in`;
  return mid < fullAt ? `The moon waxes toward ${fullName}` : 'The moon wanes toward the dark';
}

function monthMoonSentence(year: number, month: number): string {
  const news: number[] = []; const fulls: number[] = [];
  // True astronomical instants touching the month, one local date each.
  const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);
  let cursor = new Date(year, month, 1).getTime() - 2 * 864e5;
  for (let i = 0; i < 4 && cursor <= monthEnd.getTime(); i++) {
    const newAt = nextNewMoon(new Date(cursor));
    const fullAt = nextFullMoon(new Date(cursor));
    if (newAt.getFullYear() === year && newAt.getMonth() === month && !news.includes(newAt.getDate())) news.push(newAt.getDate());
    if (fullAt.getFullYear() === year && fullAt.getMonth() === month && !fulls.includes(fullAt.getDate())) fulls.push(fullAt.getDate());
    cursor = Math.max(newAt.getTime(), fullAt.getTime()) + 864e5;
  }
  const parts = [
    ...news.sort((a, b) => a - b).map(d => ({ d, t: `new moon the ${ordinal(d)}` })),
    ...fulls.sort((a, b) => a - b).map(d => ({ d, t: `full moon the ${ordinal(d)}` })),
  ].sort((a, b) => a.d - b.d).map(p => p.t);
  const s = parts.join(' · ');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

// A small candle flame for "done".
function Flame({ size = 11 }: { size?: number }) {
  return (
    <Svg width={size * 0.7} height={size} viewBox="0 0 7 10">
      <Path d="M3.5 0C4.4 2 6.5 3.6 6.5 6.4C6.5 8.4 5.1 10 3.5 10C1.9 10 0.5 8.4 0.5 6.4C0.5 4.6 1.8 3.6 2.4 2.3C2.7 3.4 3.2 3.9 3.6 4.1C3.8 2.8 3.7 1.4 3.5 0Z" fill={C.gold} />
    </Svg>
  );
}

const SIGN_ICON: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  synchronicity: 'all-inclusive', omen: 'visibility', dream: 'bedtime', encounter: 'people-outline', symbol: 'star-outline', number: 'tag',
};
const SIGN_LABEL: Record<string, string> = {
  synchronicity: 'Synchronicity', omen: 'Omen', dream: 'Dream', encounter: 'Encounter', symbol: 'Symbol', number: 'Number',
};
const SIGN_COLOR: Record<string, string> = {
  synchronicity: '#9FDDB9', omen: '#D9C2E8', dream: '#B9C6F2', encounter: '#E8A0AC', symbol: '#E3C98A', number: '#E3C98A',
};

function SignGlyph({ type, size = 22 }: { type: string; size?: number }) {
  const col = SIGN_COLOR[type] || C.lavender;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: col + '99', backgroundColor: col + '22', alignItems: 'center', justifyContent: 'center' }}>
      <MaterialIcons name={SIGN_ICON[type] || 'auto-awesome'} size={size * 0.58} color={col} />
    </View>
  );
}

// The path of an ask: asked-moon → signs along the way → tonight's moon (or a star when it came to pass).
function MoonLine({ start, end, signs, granted }: { start: Date; end: Date; signs: { id: string; date: string; signType?: string }[]; granted: boolean }) {
  const [w, setW] = useState(0);
  const H = 30, R = 13;
  const span = Math.max(1, end.getTime() - start.getTime());
  const x0 = R, x1 = Math.max(R, w - R);
  return (
    <View style={{ height: H, marginTop: 12 }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <>
          <Svg width={w} height={H} style={{ position: 'absolute' }}>
            {granted ? (
              <>
                <Defs>
                  <SvgLinearGradient id="gl" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor={C.gold} stopOpacity="0.25" />
                    <Stop offset="1" stopColor={C.gold} stopOpacity="1" />
                  </SvgLinearGradient>
                </Defs>
                <Line x1={x0 + R} y1={H / 2} x2={x1 - 10} y2={H / 2} stroke="url(#gl)" strokeWidth={1.5} />
              </>
            ) : (
              <Line x1={x0 + R} y1={H / 2} x2={x1 - R} y2={H / 2} stroke="rgba(239,228,242,0.35)" strokeWidth={1} strokeDasharray="3 5" />
            )}
          </Svg>
          <View style={{ position: 'absolute', left: x0 - R, top: H / 2 - R }}><Moon size={R * 2} date={start} /></View>
          {!granted ? signs.map(s => {
            const t = Math.min(0.86, Math.max(0.14, (new Date(s.date).getTime() - start.getTime()) / span));
            const cx = x0 + (x1 - x0) * t;
            return <View key={s.id} style={{ position: 'absolute', left: cx - 11, top: H / 2 - 11 }}><SignGlyph type={s.signType || 'symbol'} /></View>;
          }) : null}
          {granted ? (
            <View style={{ position: 'absolute', left: x1 - 12, top: H / 2 - 12 }}><Spark size={24} color={C.gold} /></View>
          ) : (
            <View style={{ position: 'absolute', left: x1 - R, top: H / 2 - R }}><Moon size={R * 2} date={end} /></View>
          )}
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  pad: { paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 2, minHeight: 52 },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  tab: { fontFamily: F.sans, fontSize: 15, color: C.textMuted },
  tabOn: { fontFamily: F.sansSemi, color: C.textStrong },
  headerBtns: { flexDirection: 'row', gap: 10 },
  circleBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, alignItems: 'center', justifyContent: 'center' },
  circleBtnSm: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, alignItems: 'center', justifyContent: 'center' },
  circleBtnOn: { borderColor: 'rgba(227,201,138,0.5)', backgroundColor: 'rgba(227,201,138,0.10)' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 14, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardSolid },
  searchInput: { flex: 1, fontFamily: F.sans, fontSize: 14, color: C.text, padding: 0 },

  bigTitle: { fontFamily: F.display, fontSize: 44, lineHeight: 50, color: C.textStrong, marginTop: 6 },
  catTabs: { paddingHorizontal: 20, gap: 22, paddingTop: 26, paddingBottom: 10 },
  catTab: { fontFamily: F.sans, fontSize: 15, color: C.textMuted, paddingBottom: 8 },
  catTabOn: { fontFamily: F.sansSemi, color: C.textStrong },
  catTabLine: { position: 'absolute', left: 0, bottom: 0, width: 20, height: 1.5, backgroundColor: C.textStrong, borderRadius: 1 },
  swipe: { marginBottom: 10, borderRadius: 16 },
  swipeFlat: { marginBottom: 0, borderRadius: 0 },
  swipeContent: { backgroundColor: 'transparent' },
  libRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 20, borderTopWidth: 1, borderTopColor: C.hair },
  libDot: { width: 7, height: 7, borderRadius: 4, alignSelf: 'flex-start', marginTop: 13, shadowOpacity: 0.8, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  libName: { fontFamily: F.display, fontSize: 24, color: C.textStrong },
  libSub: { fontFamily: F.displayItalic, fontSize: 17, color: C.textSoft, marginTop: 2 },
  libRight: { alignItems: 'flex-end', gap: 6, minWidth: 54 },
  libCount: { fontFamily: F.sansMedium, fontSize: 14, color: C.text },
  libNext: { fontFamily: F.sans, fontSize: 13, color: C.textMuted },

  empty: { alignItems: 'center', paddingTop: 50, gap: 10 },
  emptyTitle: { fontFamily: F.display, fontSize: 24, color: C.textStrong, textAlign: 'center', marginTop: 8 },
  emptyText: { fontFamily: F.displayItalic, fontSize: 17, color: C.textSoft, textAlign: 'center', lineHeight: 23, paddingHorizontal: 20 },
  primaryBtn: { marginTop: 10, backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 11 },
  primaryBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: C.ink },

  schedTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  monthTitle: { fontFamily: F.display, fontSize: 46, lineHeight: 52, color: C.textStrong, marginTop: 2 },
  schedTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  toggle: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, padding: 3 },
  toggleBtn: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 999 },
  toggleBtnOn: { backgroundColor: 'rgba(239,228,242,0.14)' },
  toggleText: { fontFamily: F.sans, fontSize: 12.5, color: C.textMuted },
  toggleTextOn: { fontFamily: F.sansSemi, color: C.textStrong },
  filterNote: { flexDirection: 'row', marginTop: 8 },
  filterNoteText: { fontFamily: F.sans, fontSize: 12.5, color: C.textMuted },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, marginBottom: 8 },
  navText: { fontFamily: F.displayItalic, fontSize: 18, color: C.text, textAlign: 'center' },
  navBack: { fontFamily: F.sansMedium, fontSize: 11, color: C.gold, textAlign: 'center', marginTop: 2, letterSpacing: 0.4 },

  dayBlock: { marginTop: 18 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  dayNum: { fontFamily: F.display, fontSize: 26, color: C.textStrong, fontVariant: ['lining-nums'] },
  dayName: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.6, color: C.cap },
  dayRule: { flex: 1, height: 1, backgroundColor: C.hair, marginHorizontal: 4 },
  dayPlanet: { fontFamily: F.sans, fontSize: 12, color: C.textSoft, marginRight: 4 },
  dayEmpty: { fontFamily: F.displayItalic, fontSize: 16, color: C.textMuted },

  sCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 14, paddingRight: 12, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardSolid },
  sCardToday: { borderColor: 'rgba(227,201,138,0.45)', backgroundColor: 'rgba(58,32,92,0.85)' },
  sCardLate: { borderColor: 'rgba(232,160,172,0.45)', backgroundColor: 'rgba(70,26,62,0.78)' },
  sBar: { width: 2.5, alignSelf: 'stretch', borderRadius: 2, marginVertical: 2 },
  sName: { fontFamily: F.display, fontSize: 19, color: C.textStrong },
  sSub: { fontFamily: F.displayItalic, fontSize: 15, color: C.textSoft, marginTop: 1 },
  sMeta: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.3, color: C.cap, marginTop: 4 },
  sDone: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sDoneText: { fontFamily: F.sansMedium, fontSize: 12.5, color: C.goldPale },
  sLateBtn: { borderWidth: 1, borderColor: 'rgba(232,160,172,0.6)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  sLateBtnText: { fontFamily: F.sansMedium, fontSize: 12, color: C.rose },
  sCompleteBtn: { backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  sCompleteBtnText: { fontFamily: F.sansSemi, fontSize: 12.5, color: C.ink },
  sWhen: { fontFamily: F.sans, fontSize: 12.5, color: C.textSoft },

  legend: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 16, marginTop: 22 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 6, height: 6, borderRadius: 3 },
  legendRing: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.2 },
  legendText: { fontFamily: F.sans, fontSize: 12, color: C.textSoft },
  weekFoot: { fontFamily: F.displayItalic, fontSize: 15, color: C.textMuted, textAlign: 'center', marginTop: 10 },

  calHead: { flexDirection: 'row', paddingHorizontal: 16, marginTop: 6, marginBottom: 4 },
  calHeadText: { textAlign: 'center', fontFamily: F.sansMedium, fontSize: 11, color: C.cap },
  calRow: { flexDirection: 'row', paddingHorizontal: 16 },
  calCell: { alignItems: 'center', paddingVertical: 3 },
  calInner: { alignItems: 'center', gap: 4, paddingTop: 7, paddingBottom: 6, width: '88%', borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  calToday: { borderColor: 'rgba(227,201,138,0.8)', backgroundColor: 'rgba(227,201,138,0.08)' },
  calSel: { borderColor: 'rgba(239,228,242,0.45)' },
  calLate: { borderColor: 'rgba(232,160,172,0.35)' },
  calNum: { fontFamily: F.sans, fontSize: 13, color: C.textMuted, fontVariant: ['tabular-nums'] },
  calDot: { width: 4, height: 4, borderRadius: 2 },
  calGlyph: { position: 'absolute', top: 2, right: 4, fontSize: 8, color: C.gold },

  ornRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ornText: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: C.goldDeep },
  ornLine: { flex: 1, height: 1, backgroundColor: 'rgba(227,201,138,0.22)' },
  focusNote: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, marginBottom: 16 },
  focusText: { flex: 1, fontFamily: F.displayItalic, fontSize: 17, lineHeight: 23, color: C.text },
  astroNote: { fontFamily: F.sans, fontSize: 12.5, color: C.gold, marginBottom: 12 },

  resHero: { position: 'absolute', top: 44, right: -95 },
  fracRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 4 },
  fracBig: { fontFamily: F.display, fontSize: 78, lineHeight: 84, color: C.gold, fontVariant: ['lining-nums'] },
  fracSlash: { fontFamily: F.display, fontSize: 70, lineHeight: 84, color: C.textMuted, marginHorizontal: 2 },
  resLine: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 25, color: C.textSoft, marginTop: 2, maxWidth: 220 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24, marginBottom: 10 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, paddingHorizontal: 13, paddingVertical: 7 },
  chipOn: { borderColor: 'rgba(227,201,138,0.6)', backgroundColor: 'rgba(227,201,138,0.10)' },
  chipText: { fontFamily: F.sans, fontSize: 13, color: C.textSoft },
  chipTextOn: { fontFamily: F.sansMedium, color: C.goldPale },
  askRow: { paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: C.hair },
  grantedCard: { marginTop: 16, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(227,201,138,0.35)', backgroundColor: 'rgba(60,34,80,0.72)' },
  askTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  askDot: { width: 6, height: 6, borderRadius: 3 },
  askRitual: { flex: 1, fontFamily: F.sans, fontSize: 13, color: C.textSoft },
  askTitle: { fontFamily: F.display, fontSize: 26, lineHeight: 31, color: C.textStrong, marginTop: 4 },
  askFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  askFootText: { fontFamily: F.sans, fontSize: 12, color: C.textMuted },
  askActRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  askActBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239,228,242,0.22)' },
  askActBtnGold: { borderColor: 'rgba(227,201,138,0.45)' },
  askActText: { fontFamily: F.sansMedium, fontSize: 13, color: C.textSoft, letterSpacing: 0.2 },
  hint: { fontFamily: F.displayItalic, fontSize: 14, color: C.textMuted, textAlign: 'center', marginTop: 16 },
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  title: { fontSize: 24, fontWeight: '700', color: theme.textPrimary },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.border },
  addButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  segmentWrap: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  segmentPill: { flexDirection: 'row', backgroundColor: theme.surfaceLight, borderRadius: 14, padding: 3 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: theme.surface },
  segmentText: { fontSize: 13, fontWeight: '600', color: theme.textMuted },
  segmentTextActive: { color: theme.textPrimary, fontWeight: '700' },
  libSearchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 10, backgroundColor: theme.surface, borderRadius: theme.radius.md, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: theme.border },
  libSearchInput: { flex: 1, fontSize: 14, color: theme.textPrimary, padding: 0 },
  libChipStripContainer: { marginBottom: 10 },
  libChipStripContent: { paddingHorizontal: 16, gap: 8 },
  libCatChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border },
  libCatChipText: { fontSize: 12, fontWeight: '600', color: theme.textMuted },

  libEmptyState: { alignItems: 'center', paddingVertical: 50 },
  libEmptyTitle: { fontSize: 17, fontWeight: '700', color: theme.textPrimary, marginTop: 12, marginBottom: 4 },
  libEmptyText: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', lineHeight: 18, paddingHorizontal: 24, marginBottom: 16 },
  libEmptyCta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: theme.radius.full },
  libEmptyCtaText: { fontSize: 14, fontWeight: '600', color: theme.background },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  timelinePill: { flexDirection: 'row', backgroundColor: theme.surfaceLight, borderRadius: 10, padding: 3 },
  timelineBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  timelineBtnActive: { backgroundColor: theme.surface },
  timelineBtnText: { fontSize: 12, fontWeight: '600', color: theme.textMuted },
  timelineBtnTextActive: { color: theme.primary },
  catFilterBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  catFilterBtnActive: { borderColor: theme.primary + '50', backgroundColor: theme.primary + '10' },
  catFilterLabel: { fontSize: 12, fontWeight: '600', color: theme.primary, maxWidth: 80 },
  dateStripContainer: { paddingBottom: 10 },
  dateStripContent: { paddingHorizontal: 12, gap: DAY_PILL_GAP },
  dayPill: { width: DAY_PILL_WIDTH, height: DAY_PILL_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: 'transparent' },
  dayPillToday: { backgroundColor: theme.primary + '18', borderColor: theme.primary + '40' },
  dayPillSelected: { backgroundColor: theme.accent + '22', borderColor: theme.accent },
  dayAbbr: { fontSize: 10, fontWeight: '600', color: theme.textMuted, marginBottom: 2 },
  dayAbbrToday: { color: theme.primary },
  dayAbbrSelected: { color: theme.accent },
  dayNum: { fontSize: 18, fontWeight: '700', color: theme.textSecondary },
  dayNumToday: { color: theme.primary },
  dayNumSelected: { color: theme.accent },
  dotRow: { flexDirection: 'row', gap: 3, marginTop: 3, minHeight: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  filterBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6 },
  filterText: { fontSize: 12, fontWeight: '500', color: theme.textSecondary },
  filterClear: { fontSize: 12, fontWeight: '700', color: theme.primary },
  swipeHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, paddingHorizontal: 16, paddingBottom: 6 },
  swipeHintText: { fontSize: 10, color: theme.textMuted, fontStyle: 'italic' },
  ritualCard: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: theme.border },
  cardLeftBorder: { width: 3 },
  cardBody: { flex: 1, padding: 14, gap: 10 },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  catIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1, paddingTop: 2 },
  cardName: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, marginBottom: 3 },
  cardIntention: { fontSize: 13, color: theme.textSecondary, fontStyle: 'italic', lineHeight: 18, fontFamily: theme.fonts.serif },
  cardActions: { alignItems: 'flex-end', gap: 6, paddingTop: 2 },
  daysBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  daysBadgeText: { fontSize: 10, fontWeight: '700' },
  completeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: theme.success + '50', backgroundColor: theme.success + '08' },
  cardActionBtns: { alignItems: 'flex-end', gap: 4 },
  dismissBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: theme.error + '10', borderWidth: 1, borderColor: theme.error + '25' },
  dismissBtnText: { fontSize: 10, fontWeight: '700', color: theme.error },
  completedIcon: { paddingTop: 2 },
  cardBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginLeft: 54 },
  cardBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: theme.surfaceLight },
  cardBadgeText: { fontSize: 11, fontWeight: '600', color: theme.textMuted },
  cardImageContainer: { marginTop: 12, marginLeft: 54 },

  compactRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderRadius: 10, padding: 10, minHeight: 44, overflow: 'hidden', borderWidth: 1, borderColor: theme.border },
  compactStrip: { width: 3, height: 28, borderRadius: 2 },
  compactIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  compactName: { fontSize: 13, fontWeight: '600', color: theme.textPrimary },
  compactCategory: { fontSize: 10, fontWeight: '600', color: theme.textMuted },
  compactCheck: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.success + '40', backgroundColor: theme.success + '08' },
  timelineNav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  navArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  navCenter: { flex: 1, alignItems: 'center' },
  navLabel: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  navToday: { fontSize: 12, fontWeight: '600', color: theme.primary, marginTop: 2 },

  // Moon Phase Card
  moonPhaseCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 12, marginBottom: 14, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: theme.primary + '10', borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.primary + '25' },
  moonPhaseEmoji: { fontSize: 32 },
  moonPhaseName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary, marginBottom: 2 },
  moonPhaseDesc: { fontSize: 12, color: theme.textSecondary, fontStyle: 'italic' },

  weekSummary: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 12 },
  weekSummaryText: { fontSize: 13, fontWeight: '500' },
  weekBarBg: { flex: 1, height: 4, backgroundColor: theme.surfaceLight, borderRadius: 2, overflow: 'hidden' },
  weekBarFill: { height: 4, backgroundColor: theme.success, borderRadius: 2 },
  weekDaySection: { marginHorizontal: 16, marginBottom: 4, borderRadius: theme.radius.md, overflow: 'hidden', backgroundColor: 'transparent' },
  weekDaySectionToday: { borderWidth: 1, borderColor: theme.primary + '25', backgroundColor: theme.primary + '04' },
  weekDaySectionGlow: { shadowColor: theme.primary, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  weekDayHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border },
  weekDayPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: theme.surface },
  weekDayPillToday: { backgroundColor: theme.primary + '15' },
  weekDayName: { fontSize: 12, fontWeight: '600', color: theme.textSecondary },
  weekDayNum: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  progressRing: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: 48, height: 28, borderRadius: 14, backgroundColor: theme.surface, borderWidth: 1.5, overflow: 'hidden', marginRight: 4 },
  progressRingFill: { position: 'absolute', left: 0, top: 0, height: '100%', opacity: 0.15 },
  progressText: { fontSize: 10, fontWeight: '700', zIndex: 1 },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.primary },
  weekDayRituals: { padding: 14 },
  weekDayEmpty: { paddingVertical: 14, alignItems: 'center' },
  weekDayEmptyText: { fontSize: 11, color: theme.textMuted, fontStyle: 'italic' },
  monthSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, marginBottom: 8 },
  monthSumVal: { fontSize: 16, fontWeight: '700' },
  monthSumSep: { fontSize: 14, color: theme.textMuted },
  monthSumLabel: { fontSize: 12, fontWeight: '500', color: theme.textMuted, marginLeft: 2 },
  monthSumDivider: { width: 1, height: 14, backgroundColor: theme.border, marginHorizontal: 6 },
  monthPctText: { fontSize: 13, fontWeight: '700', color: theme.primary },
  calendarCard: { marginHorizontal: 16, backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 6, marginBottom: 8 },
  calendarHeaderRow: { flexDirection: 'row' },
  calHeaderCell: { alignItems: 'center', paddingVertical: 4 },
  calHeaderText: { fontSize: 10, fontWeight: '700', color: theme.textMuted, letterSpacing: 0.5 },
  calendarWeekRow: { flexDirection: 'row' },
  calCell: { alignItems: 'center', justifyContent: 'center', paddingVertical: 5, borderRadius: 8 },
  calCellToday: { backgroundColor: theme.primary + '12' },
  calCellSelected: { backgroundColor: theme.primary + '22' },
  calCellNum: { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  calCellNumToday: { color: theme.primary, fontWeight: '700' },
  calCellNumSelected: { color: theme.primary, fontWeight: '700' },
  calDotRow: { flexDirection: 'row', gap: 2, marginTop: 2, minHeight: 4 },
  calDot: { width: 4, height: 4, borderRadius: 2 },
  calLegend: { flexDirection: 'row', justifyContent: 'center', gap: 12, paddingHorizontal: 16, marginBottom: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 5, height: 5, borderRadius: 3 },
  legendText: { fontSize: 10, fontWeight: '500', color: theme.textMuted },
  calSelectedSection: { paddingHorizontal: 16 },
  calSelectedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  calSelectedTitle: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  calSelectedCount: { fontSize: 11, fontWeight: '600', color: theme.textSecondary },
  calEmptyDay: { alignItems: 'center', paddingVertical: 20 },
  calAstroGlyph: { fontSize: 8, marginTop: 1 },
  calAstroNote: { backgroundColor: 'rgba(232,200,138,0.08)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.22)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 8 },
  calAstroNoteText: { fontSize: 12, color: '#E8C88A' },
  calEmptyText: { fontSize: 12, color: theme.textMuted },
  calHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 12 },
  calHintText: { fontSize: 11, color: theme.textMuted, fontStyle: 'italic' },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: theme.textPrimary, marginTop: 6, marginBottom: 4 },
  emptyText: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', lineHeight: 18, paddingHorizontal: 20, marginBottom: 16 },
  emptyCta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: theme.radius.full },
  emptyCtaText: { fontSize: 14, fontWeight: '600', color: theme.background },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheetContainer: { backgroundColor: '#1E0F3C', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingBottom: 40, paddingTop: 12 },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceLight, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { fontFamily: F.display, fontSize: 26, color: C.textStrong, marginBottom: 16 },
  sheetChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sheetChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  sheetChipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  sheetChipText: { fontFamily: F.sansMedium, fontSize: 14, color: C.textSoft },
  sheetChipTextActive: { color: '#FFF' },
  sheetChipCount: { fontSize: 12, fontWeight: '700', color: theme.textMuted },
  manifFilterTabs: { flexDirection: 'row', backgroundColor: theme.surfaceLight, borderRadius: theme.radius.md, padding: 3, marginBottom: 14, marginTop: 4 },
  manifFilterTab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  manifFilterTabActive: { backgroundColor: theme.surface },
  manifFilterText: { fontSize: 13, fontWeight: '500', color: theme.textMuted },
  manifFilterTextActive: { color: theme.textPrimary, fontWeight: '600' },
  manifSummaryRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  manifSummaryCard: { flex: 1, backgroundColor: theme.surface, borderRadius: theme.radius.md, paddingVertical: 16, paddingHorizontal: 12, alignItems: 'center' },
  manifSummaryValue: { fontSize: 24, fontWeight: '700', marginBottom: 4 },
  manifSummaryLabel: { fontSize: 9, fontWeight: '700', color: theme.textSecondary, letterSpacing: 0.8 },
  manifCard: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.lg, padding: 16, marginBottom: 12, borderLeftWidth: 3, overflow: 'hidden' },
  manifCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  manifRitualName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  manifDate: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  manifStatusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16, borderWidth: 1 },
  manifStatusText: { fontSize: 11, fontWeight: '600' },
  manifIntention: { fontSize: 15, color: theme.textPrimary, lineHeight: 22, fontStyle: 'italic', marginBottom: 12 },
  manifResults: { gap: 8, marginBottom: 12 },
  manifResultEntry: { backgroundColor: theme.surfaceLight, borderLeftWidth: 2, paddingHorizontal: 12, paddingVertical: 10, borderTopRightRadius: 8, borderBottomRightRadius: 8 },
  manifResultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  manifResultType: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  manifResultDate: { fontSize: 10, color: theme.textMuted },
  manifResultNote: { fontSize: 13, color: theme.textPrimary, lineHeight: 18 },
  manifActionButtons: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 10 },
  manifActionBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  manifActionBtnText: { fontSize: 12, fontWeight: '600' },
  manifLogBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderWidth: 1, borderColor: theme.primary + '40', borderRadius: 12, marginTop: 4, backgroundColor: theme.primary + '06' },
  manifLogBtnText: { fontSize: 13, fontWeight: '600', color: theme.primary },
  qlOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  qlSheet: { backgroundColor: '#1E0F3C', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%', paddingTop: 8, paddingBottom: 16 },
  qlHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: theme.surfaceLight, alignSelf: 'center', marginBottom: 12 },
  qlRitualName: { fontFamily: F.display, fontSize: 28, color: C.textStrong, textAlign: 'center', marginBottom: 16 },
  qlCosmicCard: { backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 14, borderWidth: 1, borderColor: theme.primary + '20', marginBottom: 4 },
  qlCosmicRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  qlCosmicEmoji: { fontSize: 20 },
  qlCosmicLabel: { fontFamily: F.display, fontSize: 17, color: C.textStrong },
  qlCosmicSub: { fontFamily: F.displayItalic, fontSize: 14, color: C.textSoft },
  qlCosmicDivider: { height: 1, backgroundColor: theme.border + '60', marginVertical: 6 },
  qlLabel: { fontFamily: F.sansMedium, fontSize: 11, color: C.cap, marginTop: 20, marginBottom: 8, textTransform: 'uppercase' as const, letterSpacing: 1.6 },
  qlDateField: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 12, borderWidth: 1, borderColor: theme.primary + '30' },
  qlDateText: { flex: 1, fontSize: 14, color: theme.textPrimary, fontWeight: '500' },
  qlDateHint: { fontSize: 11, color: theme.textMuted, marginTop: 4, fontStyle: 'italic' },
  qlMoodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  qlMoodChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border },
  qlMoodChipActive: { backgroundColor: theme.primary + '20', borderColor: theme.primary },
  qlMoodChipText: { fontSize: 12, fontWeight: '600', color: theme.textMuted },
  qlMoodChipTextActive: { color: theme.primary, fontWeight: '700' },
  qlNotesInput: { backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 12, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border, minHeight: 80, lineHeight: 22 },
  qlSaveBtn: { backgroundColor: C.lavender, borderRadius: 999, paddingVertical: 16, alignItems: 'center', marginTop: 22 },
  qlSaveBtnDisabled: { backgroundColor: theme.surfaceLight },
  qlSaveBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: C.ink },
  qlSaveBtnTextDisabled: { color: theme.textMuted },
  qlMoodAddChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1.5, borderColor: theme.accent + '40', borderStyle: 'dashed', backgroundColor: theme.accent + '08' },
  qlMoodAddChipText: { fontSize: 12, fontWeight: '600', color: theme.accent },
  qlMoodAddInline: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 18, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.primary + '40' },
  qlMoodAddInput: { fontSize: 12, color: theme.textPrimary, minWidth: 80, padding: 0 },
  qlDatePickerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  qlDateModal: { backgroundColor: '#231248', borderRadius: 20, paddingBottom: 16, maxHeight: '70%', width: '85%', zIndex: 100, elevation: 100 },
  qlDateModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.border },
  qlDateModalTitle: { fontSize: 17, fontWeight: '700', color: theme.textPrimary },
  qlDateModalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.surfaceLight, alignItems: 'center', justifyContent: 'center' },
  qlDateOption: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border + '40' },
  qlDateOptionActive: { backgroundColor: theme.primary + '12' },
  qlDateOptionText: { fontSize: 15, color: theme.textPrimary, fontWeight: '500' },
  qlDateOptionTextActive: { color: theme.primary, fontWeight: '700' },
});
