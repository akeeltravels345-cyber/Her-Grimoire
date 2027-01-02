// Home — redesigned (Grimoire 2026). Data and navigation are unchanged from the
// previous dashboard; only the presentation follows the approved canvas design.
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCurrentMoonPhase } from '../../constants/theme';
import { getTodayPlanet } from '../../constants/planetaryData';
import { getCurrentPlanetaryHour, formatHourTime, PlanetaryHourInfo } from '../../services/planetaryHours';
import { useApp } from '../../contexts/AppContext';
import { getComputedStatus, getDaysUntil, Ritual } from '../../services/mockData';
import { isRecurring, calendarDaysBetween, isOccurrenceDone, isOccurrenceSkipped } from '../../services/recurrence';
import { getCyclePosition, getUpcomingAstroDays } from '../../services/lunarCycles';
import { LUNAR_CYCLES_ENABLED } from '../../constants/featureFlags';
import { formatMonthLong, formatShortDate } from '../../utils/dateHelpers';
import { moonPhaseIndex, nextFullMoon } from '../../utils/moonPhase';
import StarField from '../../components/StarField';
import NotificationBell from '../../components/NotificationBell';
import PlanetVisual from '../../components/PlanetVisual';
import { resolveCategoryColor } from '../../utils/categoryHelpers';
import SwipeableRow from '../../components/SwipeableRow';
import { C, F, T, card, Spark, Ornament, Moon } from '../../components/rd';
import PracticeDial, { DayMark } from '../../components/rd/PracticeDial';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getMoonPhaseIndex(): number {
  return moonPhaseIndex(new Date());
}

/** A ritual belongs to a category through its categories[] (or the legacy single field). */
function inCategory(r: any, catId: string): boolean {
  return (Array.isArray(r.categories) && r.categories.includes(catId)) || r.category === catId;
}
function firstCategory(r: any): string | undefined {
  return (Array.isArray(r.categories) && r.categories[0]) || r.category;
}

const PROFILE_KEY = 'grimoire_profile';

/** Mix a hex colour toward white (0 = unchanged, 1 = white). */
function lighten(hex: string, k: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const ch = (i: number) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0');
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { rituals, categories, categoryColors, manifestations, updateRitual, currentMonthIntention, coreCategories, monthlyStreak, standaloneEntries, monthlySnapshots, activeEssence, currentCycle, setViewingMonthDirect } = useApp();
  const moonPhase = getCurrentMoonPhase();
  const moonPhaseIndex = getMoonPhaseIndex();
  const todayPlanet = getTodayPlanet();

  const [firstName, setFirstName] = useState('');
  const [currentHour, setCurrentHour] = useState<PlanetaryHourInfo | null>(null);
  const [intentionBannerDismissed, setIntentionBannerDismissed] = useState(false);
  const [showAllOverdue, setShowAllOverdue] = useState(false);
  const [reviewBannerDismissed, setReviewBannerDismissed] = useState(false);
  const [newMonthCardDismissed, setNewMonthCardDismissed] = useState(false);

  useEffect(() => {
    const update = () => setCurrentHour(getCurrentPlanetaryHour());
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, []);

  // Re-render on focus (statuses) and re-read the name (it can change in Profile).
  const [, setRefreshTrigger] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      setRefreshTrigger(t => t + 1);
      AsyncStorage.getItem(PROFILE_KEY)
        .then(raw => { if (raw) setFirstName((JSON.parse(raw)?.firstName || '').trim()); })
        .catch(() => {});
    }, [])
  );

  // ── Monthly cycle banners ──
  const now_mc = new Date();
  const dayOfMonth_mc = now_mc.getDate();
  const currentMonthStr_mc = `${now_mc.getFullYear()}-${String(now_mc.getMonth() + 1).padStart(2, '0')}`;
  const daysInMonth_mc = new Date(now_mc.getFullYear(), now_mc.getMonth() + 1, 0).getDate();
  const needsIntention = !currentMonthIntention.intentionSet || currentMonthIntention.month !== currentMonthStr_mc;

  const showNewMonthCard = useMemo(() => !newMonthCardDismissed && dayOfMonth_mc === 1 && needsIntention,
    [newMonthCardDismissed, needsIntention, dayOfMonth_mc]);
  const showIntentionBanner = useMemo(() => !intentionBannerDismissed && (dayOfMonth_mc === 2 || dayOfMonth_mc === 3) && needsIntention,
    [intentionBannerDismissed, needsIntention, dayOfMonth_mc]);
  const showReviewBanner = useMemo(() => {
    if (reviewBannerDismissed) return false;
    const monthSnapshot = monthlySnapshots.find(s => s.month === currentMonthStr_mc);
    if (monthSnapshot && monthSnapshot.reflection) return false;
    return dayOfMonth_mc >= daysInMonth_mc - 3;
  }, [reviewBannerDismissed, dayOfMonth_mc, daysInMonth_mc, monthlySnapshots, currentMonthStr_mc]);

  const intentionMonthName = useMemo(() => formatMonthLong(new Date()), []);

  // The intention editor edits whatever month the app was last viewing, which
  // persists across sessions. Every Home entry point means "this month", so
  // snap to it before opening.
  const openMonthlyIntention = () => {
    setViewingMonthDirect(currentMonthStr_mc);
    router.push('/monthly-intention');
  };

  const overdueRituals = useMemo(() => rituals
    .map(r => ({ ...r, computedStatus: getComputedStatus(r) }))
    .filter(r => r.computedStatus === 'overdue')
    .sort((a, b) => {
      const da = a.scheduledDate ? new Date(a.scheduledDate).getTime() : Infinity;
      const db = b.scheduledDate ? new Date(b.scheduledDate).getTime() : Infinity;
      return da - db;
    }), [rituals]);

  const heroStats = useMemo(() => {
    const cycleStart = currentCycle ? new Date(currentCycle.newMoonAt).getTime() : 0;
    let rites = 0;
    rituals.forEach(r => r.journal.forEach(j => { if (new Date(j.date).getTime() >= cycleStart) rites++; }));
    const askSigns = manifestations.reduce((n, m) =>
      n + m.results.filter(x => x.type === 'sign' && new Date(x.date).getTime() >= cycleStart).length, 0);
    const signs = (currentCycle?.signs.length || 0) + askSigns;
    const weeks = activeEssence
      ? Math.max(1, Math.ceil((Date.now() - new Date(activeEssence.createdAt).getTime()) / (7 * 24 * 60 * 60 * 1000)))
      : 0;
    return { rites, weeks, signs };
  }, [rituals, manifestations, currentCycle, activeEssence]);

  // ═══ This month's practice ═══
  const monthly = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);
    const startOfToday = new Date(year, month, today);

    // One entry per occurrence this month: recurring rituals expand from
    // their rule (history from completedDates, future from the pattern),
    // one-time rituals contribute their scheduled date.
    type MonthOcc = { r: Ritual; day: number; done: boolean; missed: boolean };
    const monthOccs: MonthOcc[] = [];
    rituals.forEach(r => {
      if (isRecurring(r)) {
        calendarDaysBetween(r, monthStart, monthEnd).forEach(occ => {
          if (isOccurrenceSkipped(r, occ)) return;
          const done = isOccurrenceDone(r, occ);
          monthOccs.push({ r, day: occ.getDate(), done, missed: !done && occ < startOfToday });
        });
        return;
      }
      if (!r.scheduledDate || r.status === 'dismissed') return;
      const d = new Date(r.scheduledDate);
      if (d < monthStart || d > monthEnd) return;
      const done = r.status === 'completed';
      monthOccs.push({ r, day: d.getDate(), done, missed: !done && d < startOfToday });
    });
    const completed = monthOccs.filter(o => o.done).length;
    const missed = monthOccs.filter(o => o.missed).length;

    const marks: Record<number, DayMark> = {};
    monthOccs.forEach(o => {
      const m: DayMark = o.done ? 'done' : o.missed ? 'missed' : 'ahead';
      const prev = marks[o.day];
      // a day shows its most urgent state: missed > ahead > done
      if (!prev || m === 'missed' || (m === 'ahead' && prev === 'done')) marks[o.day] = m;
    });

    const core = coreCategories.map(catId => {
      const cat = categories.find(c => c.id === catId);
      const catOccs = monthOccs.filter(o => inCategory(o.r, catId));
      return {
        catId,
        name: (cat?.name || catId).replace(/ (Work|Magick)$/i, ''),
        color: resolveCategoryColor(catId, categoryColors, categories),
        scheduled: catOccs.length,
        completed: catOccs.filter(o => o.done).length,
      };
    });

    return { year, month, today, monthName: formatMonthLong(now), daysRemaining: daysInMonth - today, completed, total: monthOccs.length, missed, marks, core };
  }, [rituals, categories, categoryColors, coreCategories]);

  const todayRituals = useMemo(() => {
    const now = new Date();
    const sameLocalDay = (iso: string) => {
      const d = new Date(iso);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    };
    return rituals.filter(r => r.scheduledDate && sameLocalDay(r.scheduledDate) && r.status !== 'completed' && r.status !== 'dismissed');
  }, [rituals]);

  const recentEntries = useMemo(() => {
    type ActivityEntry = { id: string; ritualName: string; ritualId?: string; category?: string; date: string; notes: string; mood: string; isStandalone?: boolean };
    const entries: ActivityEntry[] = [];
    rituals.forEach(r => r.journal.forEach(j => entries.push({ ...j, mood: (j as any).mood || ((j as any).moods || [])[0] || '', ritualName: r.name, ritualId: r.id, category: firstCategory(r) })));
    standaloneEntries.forEach(e => entries.push({
      id: e.id, ritualName: e.title || e.type, date: e.date, notes: e.notes,
      mood: (e as any).mood || ((e as any).moods || [])[0] || '', isStandalone: true,
    }));
    return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 4);
  }, [rituals, standaloneEntries]);

  const now = new Date();
  const dateCap = `${now.toLocaleDateString(undefined, { weekday: 'long' })} · ${now.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`;
  const greeting = getGreeting();
  const fullMoonAt = nextFullMoon(now);
  const planetTint = lighten(todayPlanet.color, 0.45);
  const workings = (() => { const w = todayPlanet.bestWorkings.slice(0, 4).join(', ').toLowerCase(); return w.charAt(0).toUpperCase() + w.slice(1); })();

  const goMoon = () => router.push({ pathname: '/(tabs)/planetary', params: { tab: 'moon' } });

  return (
    <LinearGradient
      colors={['#4A2875', '#3A1F65', '#2D1855', '#231245', '#1C0E3A']}
      locations={[0, 0.2, 0.45, 0.7, 1]}
      start={{ x: 0.25, y: 0 }}
      end={{ x: 0.75, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={['top']} style={s.container}>
        <LinearGradient colors={['rgba(150,80,180,0.15)', 'rgba(100,60,160,0.06)', 'rgba(80,50,150,0.08)', 'rgba(102,103,171,0.12)']}
          locations={[0, 0.35, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.wash} pointerEvents="none" />
        <LinearGradient colors={['rgba(180,120,220,0.12)', 'transparent']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
          style={s.topGlow} pointerEvents="none" />
        <LinearGradient colors={['transparent', 'rgba(20,10,40,0.5)']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
          style={s.vignette} pointerEvents="none" />
        <StarField starCount={80} showShootingStar={true} />

        <ScrollView style={{ flex: 1, zIndex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={s.headerRow}>
            {/* #B8ABCF: AA contrast (>4.5:1) on the light top of the gradient */}
            <Text style={[T.cap, { color: '#B8ABCF' }]}>{dateCap}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable accessibilityLabel="Write in journal" onPress={() => router.push('/write-journal' as any)} style={s.ghostBtn}>
                <MaterialIcons name="edit-note" size={19} color="#CDBEDB" />
              </Pressable>
              <Pressable accessibilityLabel="Add ritual" onPress={() => router.push('/add-ritual')} style={[s.ghostBtn, s.solidBtn]}>
                <MaterialIcons name="add" size={21} color={C.ink} />
              </Pressable>
              <NotificationBell style={s.ghostBtn} />
              <Pressable accessibilityLabel="Profile" onPress={() => router.push('/profile')} style={s.ghostBtn}>
                <MaterialIcons name="person-outline" size={19} color="#CDBEDB" />
              </Pressable>
            </View>
          </View>
          <Text style={s.greeting} accessibilityRole="header">
            {greeting}{firstName ? ',' : ''}
            {firstName ? <Text style={s.greetingName}>{'\n'}{firstName}</Text> : null}
          </Text>

          {/* ═══ Month banners ═══ */}
          {showNewMonthCard ? (
            <Banner glyph={<Spark size={14} />} title={`Welcome to ${intentionMonthName}`} sub="A new chapter begins. Set your intention and plan your month."
              onPress={openMonthlyIntention} onClose={() => setNewMonthCardDismissed(true)} gold />
          ) : null}
          {showReviewBanner ? (
            <Banner glyph={<Moon size={22} phaseIndex={7} />} title="This chapter is closing" sub={`Reflect on ${intentionMonthName} before it passes`}
              onPress={() => router.push('/month-review' as any)} onClose={() => setReviewBannerDismissed(true)} />
          ) : null}
          {showIntentionBanner ? (
            <Banner glyph={<Spark size={14} />} title={`Set your ${intentionMonthName} intention`} sub="One sentence for the whole month."
              onPress={openMonthlyIntention} onClose={() => setIntentionBannerDismissed(true)} gold />
          ) : null}
          {LUNAR_CYCLES_ENABLED && currentCycle && !currentCycle.closedAt && getCyclePosition(new Date()).isDarkMoonWindow ? (
            <Banner glyph={<Moon size={22} phaseIndex={0} />} title="The moon goes dark" sub="Time to close the cycle" onPress={() => router.push('/recalibration' as any)} />
          ) : null}
          {LUNAR_CYCLES_ENABLED && currentCycle && !currentCycle.harvestDoneAt && !getCyclePosition(new Date()).isDarkMoonWindow && getCyclePosition(new Date()).half === 'waning' ? (
            <Banner glyph={<Moon size={22} phaseIndex={4} />} title={`The moon is full${activeEssence ? ` over ${activeEssence.title}` : ''}`} sub="Harvest awaits. Let's see what moved" onPress={() => router.push('/harvest' as any)} gold />
          ) : null}

          {/* ═══ The essence (lunar-cycles V2, currently switched off) ═══ */}
          {LUNAR_CYCLES_ENABLED ? (!activeEssence ? (
            <Banner glyph={<Moon size={22} phaseIndex={0} />} title="What are you calling in?" sub="When you're ready, name the essence of this moon." onPress={() => router.push('/planting' as any)} gold />
          ) : (
            <Pressable style={[card, { padding: 18, marginTop: 16 }]} onPress={() => router.push('/planting' as any)}>
              <Text style={[T.cap, { color: C.goldDeep }]}>What you're calling in</Text>
              <Text style={[T.display, { fontSize: 26, marginTop: 4 }]}>{activeEssence.title}</Text>
              <View style={{ flexDirection: 'row', marginTop: 14 }}>
                {[['Rituals', heroStats.rites], ['Weeks', heroStats.weeks], ['Signs', heroStats.signs]].map(([l, v]) => (
                  <View key={l as string} style={{ flex: 1, alignItems: 'center' }}>
                    <Text style={[T.display, { fontSize: 28, color: C.goldPale }]}>{v as number}</Text>
                    <Text style={[T.cap, { fontSize: 9 }]}>{l as string}</Text>
                  </View>
                ))}
              </View>
            </Pressable>
          )) : null}

          {/* ═══ Today's planet + tonight's moon ═══ */}
          <View style={s.cosmicRow}>
            <Pressable style={[card, s.cosmicCard]} onPress={() => router.push('/(tabs)/planetary')} accessibilityLabel={`Day of ${todayPlanet.name}. ${todayPlanet.bestWorkings.slice(0, 4).join(', ')}`}>
              <View style={s.cosmicArt}><PlanetVisual planetKey={todayPlanet.key} size={60} showGlow /></View>
              <Text style={[T.cap, s.cosmicCap]}><Text style={{ color: planetTint }}>{todayPlanet.day}</Text> · Day of</Text>
              <Text style={[s.cosmicTitle, { color: planetTint }]}>{todayPlanet.name}</Text>
              <Text style={[s.cosmicLine, { color: planetTint }]} numberOfLines={3}>{workings}</Text>
              {currentHour ? (
                <View style={s.cosmicFoot}>
                  <PlanetVisual planetKey={currentHour.planet.key} size={14} showGlow={false} />
                  <Text style={s.footText}>{currentHour.planet.name} hour · {formatHourTime(currentHour.startTime)}</Text>
                </View>
              ) : null}
            </Pressable>

            <Pressable style={[card, s.cosmicCard]} onPress={goMoon} accessibilityLabel={`Moon: ${moonPhase.name}. ${moonPhase.energy}`}>
              <View style={s.cosmicArt}><Moon size={74} phaseIndex={moonPhaseIndex} hero /></View>
              <Text style={[T.cap, s.cosmicCap]}>Moon</Text>
              <Text style={s.cosmicTitle}>{moonPhase.name}</Text>
              <Text style={s.cosmicLine} numberOfLines={3}>{moonPhase.energy}</Text>
              <View style={s.cosmicFoot}>
                <Moon size={14} phaseIndex={4} />
                <Text style={s.footText}>Full moon · {fullMoonAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              </View>
            </Pressable>
          </View>

          {/* ═══ Upcoming alignments ═══ */}
          <View style={[card, { marginTop: 14, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 6 }]}>
            <Ornament label="Upcoming Alignments" />
            <View style={{ marginTop: 10 }}>
              {getUpcomingAstroDays().map((d, i) => {
                const isFull = d.name.startsWith('Full Moon');
                const isNew = d.name.startsWith('New Moon');
                return (
                  <Pressable key={i} style={s.astroRow} accessibilityLabel={`${d.name}, ${d.date.toDateString()}`}
                    onPress={() => router.push({ pathname: '/alignment', params: {
                      kind: isFull ? 'full' : isNew ? 'new' : 'season',
                      date: d.date.toISOString(),
                      name: isFull ? d.name.replace('Full Moon · ', '') : d.name,
                    } })}>
                    <View style={{ width: 28, alignItems: 'center' }}>
                      {isFull ? <Moon size={22} phaseIndex={4} /> : isNew ? <Moon size={22} phaseIndex={0} /> : <PlanetVisual planetKey="sun" size={20} showGlow={false} />}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[T.display, { fontSize: 19 }]} numberOfLines={1}>{d.name.replace('Full Moon · ', 'Full ')}</Text>
                      <Text style={[T.italic, { fontSize: 14, color: C.textMuted }]} numberOfLines={1}>{d.energy}</Text>
                    </View>
                    <Text style={s.astroDate}>{d.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* ═══ Slipped past ═══ */}
          {overdueRituals.length > 0 ? (
            <View style={{ marginTop: 24 }}>
              <Ornament label={`${overdueRituals.length} slipped past`} />
              {(showAllOverdue ? overdueRituals : overdueRituals.slice(0, 3)).map(r => {
                const days = r.scheduledDate ? getDaysUntil(r.scheduledDate) : null;
                const catColor = resolveCategoryColor(firstCategory(r) as any, categoryColors, categories);
                return (
                  <SwipeableRow key={r.id} onDelete={() => updateRitual(r.id, { status: 'dismissed' as any, scheduledDate: undefined })}>
                    <Pressable style={[s.ritualCard, s.lateCard]} onPress={() => router.push(`/ritual/${r.id}`)}>
                      <View style={[s.catBar, { backgroundColor: catColor, shadowColor: catColor }]} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={s.ritualName} numberOfLines={1}>{r.name}</Text>
                        {r.intention ? <Text style={s.ritualIntent} numberOfLines={1}>{r.intention}</Text> : null}
                      </View>
                      {days !== null ? <Text style={s.lateText}>{Math.abs(days)}d late</Text> : null}
                    </Pressable>
                  </SwipeableRow>
                );
              })}
              {overdueRituals.length > 3 && !showAllOverdue ? (
                <Pressable style={s.overdueMoreBtn} onPress={() => setShowAllOverdue(true)}>
                  <Text style={s.overdueMoreText}>Show all {overdueRituals.length}</Text>
                </Pressable>
              ) : null}
              <Pressable
                style={s.letPassBtn}
                onPress={() => {
                  overdueRituals.forEach(r => updateRitual(r.id, { status: 'dismissed' as any, scheduledDate: undefined }));
                  setShowAllOverdue(false);
                }}
              >
                <Text style={s.letPassText}>Let these pass</Text>
              </Pressable>
              <Text style={s.letPassHint}>No judgment. They lapse quietly and the schedule carries on.</Text>
            </View>
          ) : null}

          {/* ═══ Tonight's rituals ═══ */}
          {todayRituals.length > 0 ? (
            <View style={{ marginTop: 24 }}>
              <Ornament label={`Today · ${todayRituals.length}`} />
              {todayRituals.map(r => {
                const catColor = resolveCategoryColor(firstCategory(r) as any, categoryColors, categories);
                return (
                  <Pressable key={r.id} style={[s.ritualCard, s.todayCard]} onPress={() => router.push(`/ritual/${r.id}`)}>
                    <View style={[s.catBar, { backgroundColor: catColor, shadowColor: catColor }]} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.ritualName} numberOfLines={1}>{r.name}</Text>
                      {r.intention ? <Text style={s.ritualIntent} numberOfLines={1}>{r.intention}</Text> : null}
                    </View>
                    <Pressable style={s.completeBtn} hitSlop={6} accessibilityLabel={`Complete ${r.name}`}
                      onPress={() => router.push({ pathname: '/log-ritual', params: { ritualId: r.id } } as any)}>
                      <Text style={s.completeText}>Complete</Text>
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* ═══ This month's practice — the moon dial ═══ */}
          <View style={[card, { marginTop: 24, padding: 18 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Text style={[T.display, { fontSize: 28 }]}>{monthly.monthName}&#39;s Practice</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 12, color: C.textMuted }}>{monthly.daysRemaining} days left</Text>
            </View>
            {monthlyStreak > 0 ? (
              <Text style={[T.italic, { fontSize: 14, color: C.goldPale, marginTop: 2 }]}>{monthlyStreak} month streak</Text>
            ) : null}

            {currentMonthIntention.intentionSet ? (
              <Pressable style={s.intentionBox} onPress={openMonthlyIntention}>
                <Text style={[T.cap, { fontSize: 9, color: C.goldDeep }]}>This month&#39;s intention</Text>
                <Text style={[T.italic, { fontSize: 21, lineHeight: 27, color: C.textStrong, marginTop: 6 }]}>“{currentMonthIntention.intention}”</Text>
              </Pressable>
            ) : (
              <Pressable style={s.intentionBox} onPress={openMonthlyIntention}>
                <Text style={[T.cap, { fontSize: 9, color: C.goldDeep }]}>This month&#39;s intention</Text>
                <Text style={[T.italic, { fontSize: 18, marginTop: 6 }]}>Not yet spoken. Set it →</Text>
              </Pressable>
            )}

            <Pressable style={{ marginTop: 18 }} onPress={() => router.push('/(tabs)/rituals')}>
              <PracticeDial year={monthly.year} month={monthly.month} today={monthly.today} marks={monthly.marks}
                done={monthly.completed} total={monthly.total} missed={monthly.missed} />
            </Pressable>

            {monthly.core.length > 0 ? (
              <>
                <Ornament label="Core practice" style={{ marginTop: 22 }} />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  {monthly.core.map(c => {
                    const done = c.scheduled > 0 && c.completed >= c.scheduled;
                    const dots = Math.max(1, Math.min(c.scheduled, 4));
                    return (
                      <Pressable key={c.catId} style={s.coreChip} onPress={() => c.scheduled === 0 ? router.push(`/add-ritual?category=${encodeURIComponent(c.catId)}`) : router.push('/(tabs)/rituals')}>
                        <View style={{ flexDirection: 'row', gap: 4 }}>
                          {Array.from({ length: dots }).map((_, k) => (
                            <View key={k} style={[s.dot, k < c.completed ? { backgroundColor: c.color, shadowColor: c.color } : { borderWidth: 1, borderColor: c.color, opacity: 0.6 }]} />
                          ))}
                        </View>
                        <Text style={[T.display, { fontSize: 16, color: '#EFE4F2' }]} numberOfLines={1}>{c.name}</Text>
                        <Text style={{ fontFamily: F.sans, fontSize: 11, color: done ? C.done : c.scheduled === 0 ? C.textMuted : c.color }}>
                          {c.scheduled === 0 ? 'Schedule →' : `${c.completed}/${c.scheduled}${done ? ' ✓' : ''}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
          </View>

          {/* ═══ Recent pages ═══ */}
          {recentEntries.length > 0 ? (
            <View style={{ marginTop: 24 }}>
              <Ornament label="Recent pages" right={
                <Pressable onPress={() => router.push('/(tabs)/journal')} hitSlop={8}><Text style={s.seeAll}>See all</Text></Pressable>
              } />
              {recentEntries.map(entry => {
                const catColor = entry.category ? resolveCategoryColor(entry.category as any, categoryColors, categories) : C.lavender;
                return (
                  <Pressable key={entry.id} style={s.pageRow}
                    onPress={() => router.push({ pathname: '/journal-entry/[id]', params: entry.isStandalone ? { id: entry.id } : { id: entry.id, ritualId: entry.ritualId! } } as any)}>
                    <View style={[s.pageDot, { backgroundColor: catColor, shadowColor: catColor }]} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[T.display, { fontSize: 19 }]} numberOfLines={1}>{entry.ritualName}</Text>
                      {entry.notes ? <Text style={[T.italic, { fontSize: 15, lineHeight: 20, marginTop: 2 }]} numberOfLines={2}>{entry.notes}</Text> : null}
                      <Text style={s.pageMeta}>{formatShortDate(entry.date)}{entry.mood ? ` · ${entry.mood}` : ''}{entry.isStandalone ? ' · Personal' : ''}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function Banner({ glyph, title, sub, onPress, onClose, gold }: {
  glyph: React.ReactNode; title: string; sub: string; onPress: () => void; onClose?: () => void; gold?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={[card, s.banner, gold && { borderColor: 'rgba(227,201,138,0.35)', backgroundColor: 'rgba(227,201,138,0.07)' }]}>
      <View style={{ width: 28, alignItems: 'center' }}>{glyph}</View>
      <View style={{ flex: 1 }}>
        <Text style={[T.display, { fontSize: 19 }]}>{title}</Text>
        <Text style={[T.italic, { fontSize: 14, color: C.textMuted, marginTop: 1 }]}>{sub}</Text>
      </View>
      {onClose ? (
        <Pressable onPress={(e) => { e.stopPropagation?.(); onClose(); }} hitSlop={12} accessibilityLabel="Dismiss">
          <MaterialIcons name="close" size={16} color={C.textMuted} />
        </Pressable>
      ) : <MaterialIcons name="chevron-right" size={18} color={C.textMuted} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  wash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 0 },
  topGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: '30%', zIndex: 0 },
  vignette: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '40%', zIndex: 0 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ghostBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(239,228,242,0.16)', alignItems: 'center', justifyContent: 'center' },
  solidBtn: { backgroundColor: C.lavender, borderWidth: 0 },
  greeting: { fontFamily: F.display, fontSize: 42, lineHeight: 46, letterSpacing: -0.4, color: C.textStrong, marginTop: 10 },
  greetingName: { fontFamily: F.displayItalic, color: '#E7D3F0' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 16 },
  cosmicRow: { flexDirection: 'row', gap: 12, marginTop: 24 },
  cosmicCard: { flex: 1, paddingTop: 18, paddingHorizontal: 14, paddingBottom: 16, alignItems: 'center' },
  cosmicArt: { height: 78, alignItems: 'center', justifyContent: 'center' },
  cosmicCap: { fontSize: 9, marginTop: 10, textAlign: 'center' },
  cosmicTitle: { fontFamily: F.displaySemi, fontSize: 22, lineHeight: 25, color: C.text, marginTop: 2, textAlign: 'center' },
  cosmicLine: { fontFamily: F.displayItalic, fontSize: 15, lineHeight: 19, color: '#B9AACB', marginTop: 4, marginBottom: 14, textAlign: 'center' },
  cosmicFoot: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 'auto', paddingTop: 12, borderTopWidth: 1, borderTopColor: C.hair },
  footText: { fontFamily: F.sans, fontSize: 11, color: C.textMuted },
  astroRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.hair },
  astroDate: { fontFamily: F.sansMedium, fontSize: 12, color: C.gold },
  ritualCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, marginTop: 10, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(239,228,242,0.14)', backgroundColor: C.cardSolid },
  lateCard: { borderColor: 'rgba(232,160,172,0.45)', backgroundColor: 'rgba(52,22,58,0.85)' },
  overdueMoreBtn: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  overdueMoreText: { fontFamily: F.sansMedium, fontSize: 13, color: C.textSoft, letterSpacing: 0.3 },
  letPassBtn: { alignSelf: 'center', marginTop: 4, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(227,201,138,0.4)' },
  letPassText: { fontFamily: F.displayItalic, fontSize: 15, color: '#E3C98A' },
  letPassHint: { fontFamily: F.sans, fontSize: 12, color: C.textMuted, textAlign: 'center', marginTop: 8 },
  todayCard: { borderColor: 'rgba(227,201,138,0.55)', backgroundColor: 'rgba(48,30,62,0.88)' },
  catBar: { width: 3, alignSelf: 'stretch', borderRadius: 2, shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  ritualName: { fontFamily: F.displaySemi, fontSize: 19, lineHeight: 23, color: '#FBF4FD' },
  ritualIntent: { fontFamily: F.displayItalic, fontSize: 16, lineHeight: 20, color: '#D6CAE3', marginTop: 2 },
  lateText: { fontFamily: F.sansMedium, fontSize: 12, color: C.rose },
  completeBtn: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: C.lavender, alignItems: 'center', justifyContent: 'center' },
  completeText: { fontFamily: F.sansSemi, fontSize: 12, color: C.ink },
  intentionBox: { marginTop: 16, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: 'rgba(227,201,138,0.08)', borderWidth: 1, borderColor: 'rgba(227,201,138,0.22)' },
  coreChip: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 16, borderWidth: 1, borderColor: C.hair },
  dot: { width: 8, height: 8, borderRadius: 4, shadowOpacity: 0.9, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  seeAll: { fontFamily: F.sansMedium, fontSize: 12, color: C.textMuted },
  pageRow: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.hair },
  pageDot: { width: 7, height: 7, borderRadius: 4, marginTop: 9, shadowOpacity: 0.9, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  pageMeta: { fontFamily: F.sans, fontSize: 11.5, color: C.textMuted, marginTop: 6 },
});
