import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../../constants/theme';
import { getTodayPlanet, PLANETS, DAY_RULERS, getPlanetByKey, PlanetData } from '../../constants/planetaryData';
import { getPlanetaryHours, getCurrentPlanetaryHour, formatHourTime, getUserTimezone, getSunInfo, setExactLocation, PlanetaryHourInfo } from '../../services/planetaryHours';
import GradientScreen from '../../components/GradientScreen';
import PlanetVisual from '../../components/PlanetVisual';
import { F, C, Cap, Spark, Ornament, Moon } from '../../components/rd';
import { formatFullDate, formatDateWithLongDay, formatWeekdayNarrow } from '../../utils/dateHelpers';
import { moonAgeDays, SYNODIC_DAYS, nextPhaseInstant, localDayKey } from '../../utils/moonPhase';

// ═══ MOON PHASE CALCULATIONS ═══
// True astronomical age via utils/moonPhase, not mean-cycle counting from a
// reference new moon; keeps the phase name and % in step with almanacs.
const LUNAR_CYCLE = SYNODIC_DAYS;

function getDaysSinceNewMoon(date: Date): number {
  return moonAgeDays(date);
}

function getMoonPhaseFromAge(age: number): { name: string; icon: string; index: number } {
  if (age < 1.85) return { name: 'New Moon', icon: '🌑', index: 0 };
  if (age < 7.38) return { name: 'Waxing Crescent', icon: '🌒', index: 1 };
  if (age < 9.23) return { name: 'First Quarter', icon: '🌓', index: 2 };
  if (age < 14.77) return { name: 'Waxing Gibbous', icon: '🌔', index: 3 };
  if (age < 16.61) return { name: 'Full Moon', icon: '🌕', index: 4 };
  if (age < 22.15) return { name: 'Waning Gibbous', icon: '🌖', index: 5 };
  if (age < 23.99) return { name: 'Last Quarter', icon: '🌗', index: 6 };
  if (age < 27.68) return { name: 'Waning Crescent', icon: '🌘', index: 7 };
  return { name: 'New Moon', icon: '🌑', index: 0 };
}

function getIllumination(age: number): number {
  return Math.round((1 - Math.cos(2 * Math.PI * age / LUNAR_CYCLE)) / 2 * 100);
}

function getNextPhaseDate(fromDate: Date, targetAge: number): Date {
  // True astronomical instant; displayed dates are then formatted in the
  // device's local timezone so they agree with home and the calendar.
  return nextPhaseInstant(targetAge / SYNODIC_DAYS, fromDate);
}

function formatLunarDate(date: Date): string {
  return formatFullDate(date);
}

// ═══ ECLIPSE DATA ═══
const UPCOMING_ECLIPSES = [
  { type: 'Annular Solar Eclipse', date: 'February 6, 2027', visibility: 'South America, Atlantic, Africa', icon: '💫' },
  { type: 'Penumbral Lunar Eclipse', date: 'February 20, 2027', visibility: 'Americas, Europe, Africa, Asia', icon: '🌕' },
  { type: 'Total Solar Eclipse', date: 'August 2, 2027', visibility: 'North Africa, Middle East, Spain', icon: '🌑' },
];

// ═══ MOON MAGIC GUIDE ═══
const MOON_MAGIC = [
  { phase: 'New Moon', icon: '🌑', color: '#9B8EC4', works: 'New beginnings, setting intentions, planting seeds of change' },
  { phase: 'Waxing', icon: '🌒', color: '#7ED4A8', works: 'Growth, attraction, building momentum, drawing in' },
  { phase: 'Full Moon', icon: '🌕', color: '#F5D5E0', works: 'Manifestation, power, gratitude, divination, charging' },
  { phase: 'Waning', icon: '🌖', color: '#E8A87C', works: 'Releasing, banishing, letting go, cord cutting' },
  { phase: 'Dark Moon', icon: '🌘', color: '#8B7DA8', works: 'Rest, shadow work, divination, inner reflection' },
];

type ScreenTab = 'planets' | 'moon';

export default function PlanetaryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const todayDow = new Date().getDay();

  const [screenTab, setScreenTab] = useState<ScreenTab>(tab === 'moon' ? 'moon' : 'planets');
  const [selectedDay, setSelectedDay] = useState(todayDow);
  const [hours, setHours] = useState<PlanetaryHourInfo[]>([]);
  const [hourTab, setHourTab] = useState<'day' | 'night'>('day');
  const timezone = getUserTimezone();
  // Bumped when she shares an exact location, so sunrise, sunset and the hours recompute.
  const [locTick, setLocTick] = useState(0);
  const [locating, setLocating] = useState(false);
  const canLocate = Platform.OS === 'web' && typeof navigator !== 'undefined' && !!(navigator as any).geolocation;
  const useMyLocation = () => {
    if (!canLocate || locating) return;
    setLocating(true);
    (navigator as any).geolocation.getCurrentPosition(
      async (pos: any) => {
        await setExactLocation(pos.coords.latitude, pos.coords.longitude);
        setLocating(false);
        setLocTick(n => n + 1);
      },
      () => setLocating(false),
      { maximumAge: 3600000, timeout: 10000 },
    );
  };

  const selectedPlanet = getPlanetByKey(DAY_RULERS[selectedDay]);
  const isToday = selectedDay === todayDow;

  const getDateForDay = useCallback((dayIndex: number) => {
    const today = new Date();
    const currentDow = today.getDay();
    let diff = dayIndex - currentDow;
    if (diff > 3) diff -= 7;
    if (diff < -3) diff += 7;
    const target = new Date(today);
    target.setDate(today.getDate() + diff);
    return target;
  }, []);

  useEffect(() => {
    if (tab === 'moon') {
      setScreenTab('moon');
    }
  }, [tab]);

  useEffect(() => {
    const targetDate = getDateForDay(selectedDay);
    const allHours = getPlanetaryHours(targetDate);
    if (!isToday) allHours.forEach(h => { h.isCurrent = false; });
    setHours(allHours);
  }, [selectedDay, isToday, getDateForDay, locTick]);
  const sun = useMemo(() => getSunInfo(getDateForDay(selectedDay)), [selectedDay, getDateForDay, locTick, hours]);

  useEffect(() => {
    if (!isToday) return;
    const interval = setInterval(() => { setHours(getPlanetaryHours()); }, 60000);
    return () => clearInterval(interval);
  }, [isToday]);

  const filteredHours = hours.filter(h => h.type === hourTab);
  const dayAbbrevs = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const handleWeekDayTap = (dayIndex: number) => { setSelectedDay(dayIndex); setHourTab('day'); Haptics.selectionAsync(); };
  const selectedDateStr = formatDateWithLongDay(getDateForDay(selectedDay));

  // ═══ Moon Tab Data ═══
  const now = useMemo(() => new Date(), []);
  const moonAge = useMemo(() => getDaysSinceNewMoon(now), [now]);
  const currentMoonPhase = useMemo(() => getMoonPhaseFromAge(moonAge), [moonAge]);
  const illumination = useMemo(() => getIllumination(moonAge), [moonAge]);

  const moonEnergyDesc = useMemo(() => {
    if (currentMoonPhase.index === 0) return 'A time of stillness and new beginnings. Set your intentions under the dark sky.';
    if (currentMoonPhase.index === 1) return 'Energy is building. Focus on growth, attraction, and drawing what you desire closer.';
    if (currentMoonPhase.index === 2) return 'A turning point. Take decisive action and overcome obstacles in your path.';
    if (currentMoonPhase.index === 3) return 'Power is swelling. Refine your work and prepare for the peak of manifestation.';
    if (currentMoonPhase.index === 4) return 'Maximum illumination and power. Manifest, celebrate, and express gratitude.';
    if (currentMoonPhase.index === 5) return 'Begin releasing what no longer serves you. Share wisdom and give thanks.';
    if (currentMoonPhase.index === 6) return 'A time of rebalancing. Let go of resistance and surrender to the flow.';
    return 'The quietest phase. Rest, reflect, and prepare for the cycle to begin anew.';
  }, [currentMoonPhase]);

  const nextFullMoon = useMemo(() => getNextPhaseDate(now, LUNAR_CYCLE / 2), [now]);
  const nextNewMoon = useMemo(() => getNextPhaseDate(now, 0), [now]);
  const nextFirstQuarter = useMemo(() => getNextPhaseDate(now, LUNAR_CYCLE / 4), [now]);
  const nextLastQuarter = useMemo(() => getNextPhaseDate(now, (LUNAR_CYCLE * 3) / 4), [now]);

  const next30Days = useMemo(() => {
    // "Full Moon" / "New Moon" mark only the single local day containing the
    // true event instant; every other day is labeled by its band at local noon.
    const eventDays = new Map<string, { name: string; icon: string; index: number }>();
    let cursor = new Date(now.getTime() - 864e5);
    for (let i = 0; i < 3; i++) {
      const newAt = nextPhaseInstant(0, cursor);
      const fullAt = nextPhaseInstant(0.5, cursor);
      eventDays.set(localDayKey(newAt), { name: 'New Moon', icon: '🌑', index: 0 });
      eventDays.set(localDayKey(fullAt), { name: 'Full Moon', icon: '🌕', index: 4 });
      cursor = new Date(Math.max(newAt.getTime(), fullAt.getTime()) + 864e5);
    }
    const days: { date: Date; phase: { name: string; icon: string; index: number }; illumination: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
      const age = getDaysSinceNewMoon(d);
      const band = getMoonPhaseFromAge(age);
      const event = eventDays.get(localDayKey(d));
      const phase = event || (band.name === 'Full Moon' || band.name === 'New Moon'
        ? (band.index === 4 ? { name: 'Waxing Gibbous', icon: '🌔', index: 3 } : age > 15 ? { name: 'Waning Crescent', icon: '🌘', index: 7 } : { name: 'Waxing Crescent', icon: '🌒', index: 1 })
        : band);
      days.push({ date: d, phase, illumination: getIllumination(age) });
    }
    return days;
  }, [now]);

  // ─── Redesign (phase 3) ────────────────────────────────────────────────────
  const [openHour, setOpenHour] = useState<string | null>(null); // null = current hour open by default
  useEffect(() => { setOpenHour(null); }, [selectedDay, hourTab]);

  const renderPlanetsTab = () => (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false}>
      <View style={st.weekGrid}>
        {dayAbbrevs.map((abbr, i) => {
          const planet = getPlanetByKey(DAY_RULERS[i]);
          const sel = i === selectedDay;
          const todayCell = i === todayDow;
          return (
            <Pressable key={abbr} style={[st.weekCell, sel ? { borderColor: planet.color + 'AA', backgroundColor: planet.color + '1F' } : null]} onPress={() => handleWeekDayTap(i)}>
              <View style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
                <PlanetVisual planetKey={planet.key} size={sel ? 24 : 20} showGlow={false} />
              </View>
              <Text style={[st.weekAbbr, sel ? { color: C.textStrong, fontFamily: F.sansSemi } : null]}>{abbr}</Text>
              <Text style={[st.weekSymbol, { color: sel ? planet.color : C.textMuted }]}>{glyph(planet.symbol)}</Text>
              {todayCell ? <View style={[st.todayDot, { backgroundColor: sel ? planet.color : C.gold }]} /> : <View style={st.todayDotSpace} />}
            </Pressable>
          );
        })}
      </View>

      {!isToday ? (
        <View style={st.dateNote}>
          <Text style={st.dateNoteText}>{selectedDateStr}</Text>
          <Pressable hitSlop={8} onPress={() => { setSelectedDay(todayDow); Haptics.selectionAsync(); }}><Text style={st.dateNoteLink}>Back to today</Text></Pressable>
        </View>
      ) : null}

      <View style={[st.card, { borderColor: selectedPlanet.color + '40' }]}>
        <View style={st.dayHead}>
          <View style={st.dayVisual}><PlanetVisual planetKey={selectedPlanet.key} size={56} showGlow /></View>
          <View style={{ flex: 1 }}>
            <Cap>{isToday ? "Today's ruling planet" : `${selectedPlanet.day} ruler`}</Cap>
            <View style={st.dayNameRow}>
              <Text style={st.dayName}>{selectedPlanet.name}</Text>
              <Text style={[st.daySymbol, { color: selectedPlanet.color }]}>{glyph(selectedPlanet.symbol)}</Text>
            </View>
          </View>
        </View>
        <Text style={st.dayEnergy}>{selectedPlanet.energy}</Text>

        <Ornament label="Best workings" style={{ marginTop: 22, marginBottom: 10 }} />
        <View style={st.chipRow}>{selectedPlanet.bestWorkings.map(w => <View key={w} style={[st.chip, { borderColor: selectedPlanet.color + '66', backgroundColor: selectedPlanet.color + '14' }]}><Text style={[st.chipText, { color: lighten(selectedPlanet.color) }]}>{w}</Text></View>)}</View>
        <Cap style={st.sub}>Herbs</Cap>
        <View style={st.chipRow}>{selectedPlanet.herbs.map(h => <View key={h} style={st.chip}><Text style={st.chipText}>{h}</Text></View>)}</View>
        <Cap style={st.sub}>Crystals</Cap>
        <View style={st.chipRow}>{selectedPlanet.crystals.map(c => <View key={c} style={st.chip}><Text style={st.chipText}>{c}</Text></View>)}</View>
        <Cap style={st.sub}>Colors</Cap>
        <View style={st.chipRow}>{selectedPlanet.colors.map(c => (
          <View key={c} style={[st.chip, st.colorChip]}>
            <View style={[st.swatch, { backgroundColor: swatch(c, selectedPlanet.color) }]} />
            <Text style={st.chipText}>{c}</Text>
          </View>
        ))}</View>
        <Pressable
          style={[st.planBtn, { borderColor: selectedPlanet.color + '66' }]}
          onPress={() => {
            const d = getDateForDay(selectedDay);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            Haptics.selectionAsync();
            router.push({ pathname: '/add-ritual', params: { date: key } });
          }}
        >
          <Text style={[st.planBtnText, { color: lighten(selectedPlanet.color) }]}>
            Plan a ritual under {selectedPlanet.name}
          </Text>
        </Pressable>
      </View>

      <View style={st.sectionHead}>
        <Text style={st.sectionTitle}>{isToday ? 'Planetary Hours' : `${selectedPlanet.day} Hours`}</Text>
        <Text style={st.sectionMeta}>{timezone}</Text>
      </View>
      <View style={st.sunRow}>
        <Text style={st.sunText}>
          Sunrise {formatHourTime(sun.sunrise)}  ·  Sunset {formatHourTime(sun.sunset)}
        </Text>
        <Text style={st.sunNote}>
          {sun.source === 'exact'
            ? 'Hours are set by sunrise and sunset at your location.'
            : sun.source === 'timezone'
              ? 'Hours are set by sunrise and sunset for your time zone.'
              : 'Using a 6 AM sunrise and 6 PM sunset.'}
        </Text>
        {canLocate && sun.source !== 'exact' ? (
          <Pressable onPress={useMyLocation} accessibilityRole="button" accessibilityLabel="Use my exact location" hitSlop={8}>
            <Text style={st.sunLink}>{locating ? 'Finding you' : 'Use my exact location'}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={st.seg}>
        {(['day', 'night'] as const).map(k => (
          <Pressable key={k} style={[st.segBtn, hourTab === k ? st.segBtnOn : null]} onPress={() => { setHourTab(k); Haptics.selectionAsync(); }}>
            <PlanetVisual planetKey={k === 'day' ? 'sun' : 'moon'} size={13} showGlow={false} />
            <Text style={[st.segText, hourTab === k ? st.segTextOn : null]}>{k === 'day' ? 'Day hours' : 'Night hours'}</Text>
          </Pressable>
        ))}
      </View>

      <View style={st.hoursCard}>
        <View style={st.hoursHeadRow}>
          <Text style={[st.hoursHead, { width: 24 }]}>#</Text>
          <Text style={[st.hoursHead, { flex: 1, marginLeft: 34 }]}>PLANET & WORKINGS</Text>
          <Text style={[st.hoursHead, { width: 84, textAlign: 'right' }]}>START</Text>
        </View>
        {filteredHours.map((h, i) => {
          const key = `${h.type}-${h.hourNumber}`;
          const open = openHour === key || (openHour === null && h.isCurrent);
          const works = h.planet.bestWorkings;
          const tint = lighten(h.planet.color);
          return (
            <Pressable
              key={key}
              style={[st.hourRow, i === filteredHours.length - 1 ? { borderBottomWidth: 0 } : null, h.isCurrent ? [st.hourRowNow, { borderColor: h.planet.color + '66' }] : null]}
              onPress={() => { setOpenHour(open ? '' : key); Haptics.selectionAsync(); }}
            >
              <View style={st.hourTop}>
                <Text style={[st.hourNum, h.isCurrent ? { color: tint } : null]}>{h.hourNumber}</Text>
                <View style={st.hourIcon}><PlanetVisual planetKey={h.planet.key} size={h.isCurrent ? 20 : 17} showGlow={false} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[st.hourName, h.isCurrent ? { color: tint } : null]}>{h.planet.name}</Text>
                  {!open ? <Text style={st.hourWorks} numberOfLines={2}>{works.slice(0, 3).join(' · ')}{works.length > 3 ? ` +${works.length - 3}` : ''}</Text> : null}
                </View>
                {h.isCurrent ? (
                  <View style={[st.nowPill, { borderColor: tint + '88' }]}><Text style={[st.nowText, { color: tint }]}>NOW · UNTIL {formatHourTime(h.endTime).replace(/\s?[AP]M$/i, '')}</Text></View>
                ) : (
                  <Text style={st.hourTime}>{formatHourTime(h.startTime)}</Text>
                )}
                <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={18} color={C.textMuted} style={{ marginLeft: 4 }} />
              </View>
              {open ? (
                <View style={[st.chipRow, { marginTop: 10, marginLeft: 58 }]}>
                  {works.map(w => <View key={w} style={[st.chip, { borderColor: h.planet.color + '66', backgroundColor: h.planet.color + '14' }]}><Text style={[st.chipText, { color: tint }]}>{w}</Text></View>)}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );

  const upcoming = [
    { name: 'Full Moon', date: nextFullMoon, idx: 4 },
    { name: 'New Moon', date: nextNewMoon, idx: 0 },
    { name: 'First Quarter', date: nextFirstQuarter, idx: 2 },
    { name: 'Last Quarter', date: nextLastQuarter, idx: 6 },
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  const renderMoonTab = () => (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false}>
      <View style={[st.card, st.heroCard]}>
        <Moon size={170} hero date={now} style={{ marginTop: 6, marginBottom: 18 }} />
        <Text style={st.heroName}>{currentMoonPhase.name}</Text>
        <View style={st.heroStats}>
          <View style={st.heroStat}><Text style={st.heroStatVal}>{illumination}%</Text><Cap style={st.heroStatLbl}>Illuminated</Cap></View>
          <View style={st.heroDivider} />
          <View style={st.heroStat}><Text style={st.heroStatVal}>{Math.round(moonAge)}</Text><Cap style={st.heroStatLbl}>Days old</Cap></View>
        </View>
        <Text style={st.heroEnergy}>{moonEnergyDesc}</Text>
        <View style={st.heroNextRow}>
          {[{ l: 'Next full moon', d: nextFullMoon, i: 4 }, { l: 'Next new moon', d: nextNewMoon, i: 0 }].map(x => (
            <View key={x.l} style={st.heroNext}>
              <Moon size={20} phaseIndex={x.i} />
              <View style={{ flex: 1 }}>
                <Text style={st.heroNextLbl} numberOfLines={1}>{x.l.toUpperCase()}</Text>
                <Text style={st.heroNextDate} numberOfLines={1}>{shortFull(x.d)}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={st.sectionHead}>
        <Text style={st.sectionTitle}>Moon Calendar</Text>
        <Text style={st.sectionMeta}>Next 30 days</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }} style={{ marginHorizontal: -16, paddingHorizontal: 16, marginBottom: 28, flexGrow: 0 }}>
        {next30Days.map((day, i) => {
          const key = day.phase.index === 0 || day.phase.index === 4;
          return (
            <View key={i} style={[st.stripDay, i === 0 ? st.stripToday : key ? st.stripKey : null]}>
              <Text style={[st.stripAbbr, i === 0 ? { color: C.gold } : null]}>{formatWeekdayNarrow(day.date)}</Text>
              <Text style={[st.stripNum, i === 0 ? { color: C.gold } : null]}>{day.date.getDate()}</Text>
              <Moon size={20} date={new Date(day.date.getFullYear(), day.date.getMonth(), day.date.getDate(), 21)} style={{ marginVertical: 4 }} />
              <Text style={[st.stripPhase, key ? { color: C.goldPale } : null]} numberOfLines={1}>{day.phase.name.split(' ').pop()}</Text>
              <View style={st.stripBar}><View style={[st.stripFill, { width: `${Math.max(day.illumination, 4)}%` }]} /></View>
            </View>
          );
        })}
      </ScrollView>

      <Text style={[st.sectionTitle, { marginBottom: 12 }]}>Upcoming Phases</Text>
      <View style={[st.card, st.listCard]}>
        {upcoming.map((e, i) => (
          <View key={e.name} style={[st.listRow, i < upcoming.length - 1 ? st.listRowRule : null]}>
            <Moon size={24} phaseIndex={e.idx} />
            <View style={{ flex: 1 }}>
              <Text style={[st.listName, i === 0 ? { color: C.goldPale } : null]}>{e.name}</Text>
              <Text style={st.listDate}>{formatLunarDate(e.date)}</Text>
            </View>
            <Text style={st.listDays}>{Math.max(1, Math.round((e.date.getTime() - now.getTime()) / 86400000))}d</Text>
          </View>
        ))}
      </View>

      <Text style={[st.sectionTitle, { marginBottom: 12 }]}>Eclipses Ahead</Text>
      <View style={[st.card, st.listCard]}>
        {UPCOMING_ECLIPSES.map((e, i) => (
          <View key={i} style={[st.listRow, { alignItems: 'flex-start' }, i < UPCOMING_ECLIPSES.length - 1 ? st.listRowRule : null]}>
            <View style={{ width: 24, alignItems: 'center', marginTop: 3 }}>
              {/Solar/.test(e.type) && /Annular/.test(e.type) ? <Spark size={16} /> : <Moon size={22} phaseIndex={/Lunar/.test(e.type) ? 4 : 0} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={st.listName}>{e.type}</Text>
              <Text style={[st.listDate, { color: C.gold }]}>{e.date}</Text>
              <Text style={st.eclipseVis}>{e.visibility}</Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={[st.sectionTitle, { marginBottom: 12 }]}>Moon Magic Timing</Text>
      <View style={[st.card, st.listCard]}>
        {MOON_MAGIC.map((m, i) => (
          <View key={m.phase} style={[st.listRow, { alignItems: 'flex-start' }, i < MOON_MAGIC.length - 1 ? st.listRowRule : null]}>
            <Moon size={24} phaseIndex={MAGIC_PHASE[i]} style={{ marginTop: 2, opacity: i === 4 ? 0.55 : 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={st.listName}>{m.phase}</Text>
              <Text style={st.magicWorks}>{m.works}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  return (
    <GradientScreen>
      <View style={st.top}>
        <Cap>{screenTab === 'planets' ? `${selectedPlanet.day} · Day of ${selectedPlanet.name}` : `${currentMoonPhase.name} · ${illumination}% illuminated`}</Cap>
        <Text style={st.title}>{screenTab === 'planets' ? 'Planetary Magic' : 'Moon Phases'}</Text>
      </View>
      <View style={[st.seg, { marginHorizontal: 16, marginBottom: 14 }]}>
        {(['planets', 'moon'] as ScreenTab[]).map(k => (
          <Pressable key={k} style={[st.segBtn, screenTab === k ? st.segBtnOn : null]} onPress={() => { setScreenTab(k); Haptics.selectionAsync(); }}>
            <MaterialIcons name={k === 'planets' ? 'brightness-7' : 'nightlight-round'} size={14} color={screenTab === k ? C.textStrong : C.textMuted} />
            <Text style={[st.segText, screenTab === k ? st.segTextOn : null]}>{k === 'planets' ? 'Planets' : 'Moon'}</Text>
          </Pressable>
        ))}
      </View>
      {screenTab === 'planets' ? renderPlanetsTab() : renderMoonTab()}
    </GradientScreen>
  );
}

// ─── helpers ──────────────────────────────────────────────────────────────────
const MAGIC_PHASE = [0, 2, 4, 5, 7]; // New, Waxing, Full, Waning, Dark → moon images
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortFull = (d: Date) => `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
/** Force text (not emoji) presentation for astrological glyphs. */
const glyph = (s: string) => (s ? s + '\uFE0E' : s);
function lighten(hex: string, amt = 0.45): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (v: number) => Math.round(v + (255 - v) * amt).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}
const SWATCHES: Record<string, string> = {
  gold: '#E3C98A', yellow: '#F2D45C', orange: '#E8974A', amber: '#E0A040', silver: '#C9CCD6', white: '#F4F1EA',
  'pale blue': '#A9C7EA', lavender: '#C8B4E8', red: '#D9534F', crimson: '#B0283A', scarlet: '#E0402E', black: '#2A2230',
  blue: '#4E7CD9', 'royal blue': '#3D5FC4', purple: '#8A55C8', 'royal purple': '#7A3FB8', indigo: '#5B4BC4', 'deep violet': '#5A2E8C',
  violet: '#9061C9', green: '#4FAE6A', 'emerald green': '#2E9E6A', emerald: '#2E9E6A', pink: '#E8A0BC', rose: '#E8A0AC', copper: '#C27A4A',
  brown: '#8A5A3A', grey: '#8E8A98', gray: '#8E8A98', 'dark blue': '#26346E', 'navy': '#22305E', turquoise: '#3FC0B8', teal: '#2E9C9C',
};
const swatch = (name: string, fallback: string) => SWATCHES[name.toLowerCase()] || fallback;

const st = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  title: { fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.textStrong, marginTop: 4 },
  seg: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, padding: 4 },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 10, borderRadius: 999 },
  segBtnOn: { backgroundColor: 'rgba(239,228,242,0.13)' },
  segText: { fontFamily: F.sans, fontSize: 13, color: C.textMuted },
  segTextOn: { fontFamily: F.sansSemi, color: C.textStrong },

  weekGrid: { flexDirection: 'row', gap: 5, marginBottom: 16, marginTop: 2 },
  weekCell: { flex: 1, borderRadius: 16, paddingTop: 10, paddingBottom: 8, alignItems: 'center', gap: 3, borderWidth: 1, borderColor: 'transparent' },
  weekAbbr: { fontFamily: F.sans, fontSize: 11, color: C.textSoft },
  weekSymbol: { fontSize: 13 },
  todayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
  todayDotSpace: { height: 4, marginTop: 2 },
  dateNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  dateNoteText: { fontFamily: F.displayItalic, fontSize: 16, color: C.textSoft },
  dateNoteLink: { fontFamily: F.sansMedium, fontSize: 12.5, color: C.gold },

  card: { backgroundColor: C.cardSolid, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 22, padding: 20, marginBottom: 28 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  dayVisual: { width: 70, height: 70, alignItems: 'center', justifyContent: 'center' },
  dayNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  dayName: { fontFamily: F.display, fontSize: 34, lineHeight: 40, color: C.textStrong },
  daySymbol: { fontSize: 24 },
  dayEnergy: { fontFamily: F.displayItalic, fontSize: 18, lineHeight: 25, color: C.text },
  sub: { marginTop: 18, marginBottom: 9 },
  planBtn: { alignSelf: 'stretch', alignItems: 'center', marginTop: 22, paddingVertical: 12, borderRadius: 999, borderWidth: 1 },
  planBtnText: { fontFamily: F.sansMedium, fontSize: 14, letterSpacing: 0.3 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, paddingHorizontal: 11, paddingVertical: 5 },
  chipText: { fontFamily: F.sans, fontSize: 12.5, color: C.textSoft },
  colorChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8 },
  swatch: { width: 9, height: 9, borderRadius: 5, borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.3)' },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { fontFamily: F.display, fontSize: 28, color: C.textStrong },
  sectionMeta: { fontFamily: F.sans, fontSize: 12, color: C.textMuted },
  sunRow: { marginTop: 2, marginBottom: 12, gap: 3 },
  sunText: { fontFamily: F.sans, fontSize: 13, color: C.text },
  sunNote: { fontFamily: F.sans, fontSize: 11.5, color: C.textMuted },
  sunLink: { fontFamily: F.sans, fontSize: 12, color: C.gold, marginTop: 4 },

  hoursCard: { marginTop: 14, backgroundColor: C.cardSolid, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 20 },
  hoursHeadRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingTop: 10, paddingBottom: 8 },
  hoursHead: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.4, color: C.cap },
  hourRow: { paddingHorizontal: 6, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.hair },
  hourRowNow: { borderWidth: 1, borderRadius: 16, backgroundColor: 'rgba(239,228,242,0.06)', marginVertical: 4, paddingHorizontal: 10 },
  hourTop: { flexDirection: 'row', alignItems: 'center' },
  hourNum: { width: 24, fontFamily: F.sans, fontSize: 12, color: C.textMuted },
  hourIcon: { width: 34, alignItems: 'center' },
  hourName: { fontFamily: F.display, fontSize: 19, color: C.textStrong },
  hourWorks: { fontFamily: F.displayItalic, fontSize: 14, color: C.textSoft, marginTop: 1 },
  hourTime: { fontFamily: F.sans, fontSize: 12.5, color: C.textSoft, width: 66, textAlign: 'right' },
  nowPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  nowText: { fontFamily: F.sansSemi, fontSize: 9.5, letterSpacing: 1.1 },

  heroCard: { alignItems: 'center', paddingTop: 24 },
  heroName: { fontFamily: F.display, fontSize: 34, color: C.textStrong },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 28, marginTop: 10, marginBottom: 14 },
  heroStat: { alignItems: 'center' },
  heroStatVal: { fontFamily: F.display, fontSize: 28, color: C.textStrong, fontVariant: ['lining-nums'] },
  heroStatLbl: { fontSize: 9.5, marginTop: 2 },
  heroDivider: { width: 1, height: 34, backgroundColor: C.hair },
  heroEnergy: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 24, color: C.text, textAlign: 'center', paddingHorizontal: 10, marginBottom: 18 },
  heroNextRow: { flexDirection: 'row', gap: 10, width: '100%' },
  heroNext: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, paddingHorizontal: 12, paddingVertical: 10 },
  heroNextLbl: { fontFamily: F.sansMedium, fontSize: 8.5, letterSpacing: 1.2, color: C.cap },
  heroNextDate: { fontFamily: F.display, fontSize: 16, color: C.textStrong, marginTop: 1 },

  stripDay: { width: 58, borderRadius: 18, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, paddingVertical: 10, alignItems: 'center' },
  stripToday: { borderColor: 'rgba(227,201,138,0.7)', backgroundColor: 'rgba(227,201,138,0.08)' },
  stripKey: { borderColor: 'rgba(244,228,190,0.35)' },
  stripAbbr: { fontFamily: F.sansMedium, fontSize: 10, color: C.cap },
  stripNum: { fontFamily: F.display, fontSize: 20, color: C.textStrong, fontVariant: ['lining-nums'] },
  stripPhase: { fontFamily: F.displayItalic, fontSize: 12, color: C.textMuted },
  stripBar: { width: 30, height: 2, borderRadius: 1, backgroundColor: 'rgba(239,228,242,0.1)', overflow: 'hidden', marginTop: 5 },
  stripFill: { height: 2, backgroundColor: C.goldPale },

  listCard: { paddingVertical: 6, paddingHorizontal: 16 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13 },
  listRowRule: { borderBottomWidth: 1, borderBottomColor: C.hair },
  listName: { fontFamily: F.display, fontSize: 19, color: C.textStrong },
  listDate: { fontFamily: F.sans, fontSize: 12, color: C.textMuted, marginTop: 1 },
  listDays: { fontFamily: F.sansMedium, fontSize: 12.5, color: C.gold },
  eclipseVis: { fontFamily: F.displayItalic, fontSize: 14, color: C.textSoft, marginTop: 2 },
  magicWorks: { fontFamily: F.displayItalic, fontSize: 15, lineHeight: 20, color: C.textSoft, marginTop: 2 },
});
