import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import GradientScreen from '../../components/GradientScreen';
import { useApp } from '../../contexts/AppContext';
import { getRecentActivity } from '../../services/mockData';
import SwipeableRow from '../../components/SwipeableRow';
import { F, C, Cap, Spark, Moon } from '../../components/rd';
import { tonightsWhisper, whisperPhaseIndex } from '../../utils/whispers';
import { pinned, HeaderFade, IconBtn, skyParts } from '../../components/journal/shared';

// Filter chips: All, Rituals, then one per personal entry type (Dream, Reflection…).
type Filter = 'all' | 'rituals' | `type:${string}`;
type ViewMode = 'timeline' | 'calendar';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function moonMood(d: Date): string {
  const i = whisperPhaseIndex(d);
  return i === 0 ? 'the moon is new' : i === 4 ? 'the moon is full' : i < 4 ? 'the moon is waxing' : 'the moon is waning';
}

// One accent colour per entry type; every row shares the same structure.
const TYPE_ACCENT: Record<string, string> = { ritual: C.gold, dream: C.lavender, encounter: C.rose, insight: C.goldPale, reflection: C.textSoft };
const accentFor = (kind: 'ritual' | 'personal', type?: string) => kind === 'ritual' ? TYPE_ACCENT.ritual : (TYPE_ACCENT[type || ''] || C.textSoft);

// Copy for an empty category, so each one explains itself.
const EMPTY_COPY: Record<string, string> = {
  reflection: 'A quiet page for what the day left behind.',
  dream: 'Dreams fade by breakfast. Catch the next one here.',
  encounter: 'A sign, a synchronicity, a crow at the window. Note the next one here.',
  insight: 'When something clicks into place, keep it here.',
};

// Small line icons for entry kinds.
function Feather({ size = 12, color = C.textSoft }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M20 4C12 4 6 9 5 17L3 21M5 17c4 0 9-2 11-7M9 13h5" stroke={color} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function Candle({ size = 12 }: { size?: number }) {
  return (
    <Svg width={size * 0.6} height={size} viewBox="0 0 8 14">
      <Path d="M4 0C4.7 1.4 5.6 2.4 5.6 3.6C5.6 4.6 4.9 5.3 4 5.3C3.1 5.3 2.4 4.6 2.4 3.6C2.4 2.6 3.3 1.8 4 0Z" fill={C.gold} />
      <Path d="M2 6.5h4v7.5H2z" fill={C.goldPale} opacity={0.85} />
    </Svg>
  );
}
function KindIcon({ kind, type }: { kind: 'ritual' | 'personal'; type?: string }) {
  if (kind === 'ritual') return <Candle />;
  if (type === 'dream') return <MaterialIcons name="nightlight-round" size={12} color={C.lavender} />;
  if (type === 'encounter') return <MaterialIcons name="visibility" size={12} color={C.rose} />;
  if (type === 'insight') return <Spark size={10} color={C.goldPale} />;
  return <Feather color={C.textSoft} />;
}

// ─── Calendar view ───────────────────────────────────────────────────────────
function CalendarView({ entryDates }: { entryDates: string[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first

  const filled = new Set<number>();
  entryDates.forEach(d => { const x = new Date(d); if (x.getFullYear() === year && x.getMonth() === month) filled.add(x.getDate()); });
  let streak = 0;
  for (let i = now.getDate(); i >= 1; i--) { if (filled.has(i)) streak++; else break; }

  const cells: (number | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={cal.card}>
      <View style={cal.head}>
        <Text style={cal.month}>{MONTHS[month]}</Text>
        {streak > 0 ? <View style={cal.streak}><Candle size={11} /><Text style={cal.streakText}>{streak} night{streak !== 1 ? 's' : ''} in a row</Text></View> : null}
      </View>
      <View style={cal.row}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={cal.dow}>{d}</Text>)}</View>
      <View style={cal.grid}>
        {cells.map((day, i) => {
          const isToday = day === now.getDate();
          const has = day !== null && filled.has(day);
          return (
            <View key={i} style={cal.cell}>
              {day !== null ? (
                <View style={[cal.day, has ? cal.dayHas : null, isToday ? cal.dayToday : null]}>
                  <Text style={[cal.num, has ? { color: C.ink, fontFamily: F.sansSemi } : null, isToday && !has ? { color: C.gold } : null]}>{day}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <Text style={cal.foot}>{filled.size} of {daysInMonth} nights written this month</Text>
    </View>
  );
}

// ─── The month in moons: every night of this month on an arc; nights with an
// entry show that night's moon, glowing. The count and streak sit inside.
function MoonArc({ entryDates }: { entryDates: string[] }) {
  const now = new Date();
  const year = now.getFullYear(), month = now.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const filled = new Set<number>();
  entryDates.forEach(d => { const x = new Date(d); if (x.getFullYear() === year && x.getMonth() === month) filled.add(x.getDate()); });
  let streak = 0;
  for (let i = now.getDate(); i >= 1; i--) { if (filled.has(i)) streak++; else if (i !== now.getDate()) break; }
  const W = 330, R = 124, cx = W / 2, cy = 150, H = 176;
  return (
    <View style={arcS.wrap} accessibilityLabel={`${filled.size} of ${days} nights written in ${MONTHS[month]}`}>
      <View style={{ width: W, height: H }}>
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Path d={`M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy}`} stroke="rgba(227,201,138,0.22)" strokeDasharray="2 5" fill="none" />
        </Svg>
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          const a = Math.PI * (1 - i / (days - 1));
          const x = cx + R * Math.cos(a), y = cy - R * Math.sin(a);
          const has = filled.has(day), isToday = day === now.getDate();
          if (has || isToday) {
            return (
              <View key={day} style={[arcS.moon, { left: x - 8, top: y - 8 }, has ? arcS.glow : arcS.today]}>
                <Moon size={16} date={new Date(year, month, day, 21)} />
              </View>
            );
          }
          return <View key={day} style={[arcS.dot, { left: x - 1.5, top: y - 1.5 }]} />;
        })}
        <View style={[arcS.center, { top: cy - 78 }]}>
          <Text style={arcS.count}>{filled.size}</Text>
          <Text style={arcS.cap}>{filled.size === 1 ? 'NIGHT' : 'NIGHTS'} WRITTEN · {MONTHS[month].toUpperCase()}</Text>
          {streak > 1 ? <View style={arcS.streak}><Candle size={10} /><Text style={arcS.streakText}>{streak} in a row</Text></View> : null}
        </View>
        <Text style={[arcS.end, { left: cx - R - 6, top: cy + 8 }]}>1</Text>
        <Text style={[arcS.end, { left: cx + R - 14, top: cy + 8, color: C.gold }]}>{days}</Text>
      </View>
    </View>
  );
}
const arcS = StyleSheet.create({
  wrap: { alignItems: 'center', marginTop: 10 },
  moon: { position: 'absolute', width: 16, height: 16 },
  glow: { shadowColor: '#E3C98A', shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  today: { borderRadius: 8, borderWidth: 1, borderColor: C.gold },
  dot: { position: 'absolute', width: 3, height: 3, borderRadius: 2, backgroundColor: 'rgba(239,228,242,0.3)' },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  count: { fontFamily: F.display, fontSize: 44, lineHeight: 46, color: '#FBF4FD' },
  cap: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.6, color: C.gold, marginTop: 2 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  streakText: { fontFamily: F.sans, fontSize: 11, color: C.textSoft },
  end: { position: 'absolute', fontFamily: F.sans, fontSize: 10, color: C.cap },
});

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function JournalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { rituals, categoryColors, standaloneEntries, deleteStandaloneEntry, journalEntryTypes } = useApp();

  const ritualEntries = useMemo(() => getRecentActivity(rituals), [rituals]);
  const [filter, setFilter] = useState<Filter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const today = useMemo(() => new Date(), []);

  type Item = {
    id: string; date: string; kind: 'ritual' | 'personal';
    title: string; notes: string; moods: string[];
    ritualId?: string; category?: string; type?: string; tags?: string[]; cosmic?: string;
  };

  const everything = useMemo<Item[]>(() => {
    const items: Item[] = [];
    ritualEntries.forEach(e => items.push({
      id: e.id, date: e.date, kind: 'ritual', title: e.ritualName, notes: e.notes,
      moods: e.moods && e.moods.length ? e.moods : (e.mood ? [e.mood] : []),
      ritualId: e.ritualId, category: e.primaryCategory, cosmic: e.cosmicContext,
    }));
    standaloneEntries.forEach(e => items.push({
      id: e.id, date: e.date, kind: 'personal', title: e.title, notes: e.notes,
      moods: e.moods && e.moods.length ? e.moods : (e.mood ? [e.mood] : []),
      type: e.type, tags: e.tags,
    }));
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [ritualEntries, standaloneEntries]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    standaloneEntries.forEach(e => { m[e.type] = (m[e.type] || 0) + 1; });
    return m;
  }, [standaloneEntries]);

  const chips = useMemo(() => [
    { key: 'all' as Filter, label: 'All', n: everything.length },
    { key: 'rituals' as Filter, label: 'Rituals', n: ritualEntries.length },
    ...journalEntryTypes.map(t => ({ key: `type:${t.id}` as Filter, label: t.label + (t.label.endsWith('s') ? '' : 's'), n: counts[t.id] || 0, type: t.id })),
  ], [everything.length, ritualEntries.length, journalEntryTypes, counts]);

  const shown = useMemo(() => {
    let items = everything;
    if (filter === 'rituals') items = items.filter(i => i.kind === 'ritual');
    else if (filter.startsWith('type:')) { const t = filter.slice(5); items = items.filter(i => i.kind === 'personal' && i.type === t); }
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      items = items.filter(i =>
        i.title.toLowerCase().includes(q) || i.notes.toLowerCase().includes(q) ||
        i.tags?.some(t => t.toLowerCase().includes(q)) || i.moods.some(m => m.toLowerCase().includes(q)));
    }
    return items;
  }, [everything, filter, searchQuery]);

  // Month sections for the timeline.
  const months = useMemo(() => {
    const out: { key: string; label: string; items: Item[] }[] = [];
    shown.forEach(it => {
      const d = new Date(it.date);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let sec = out.find(s => s.key === key);
      if (!sec) {
        const isNow = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth();
        const label = `${MONTHS[d.getMonth()]}${d.getFullYear() !== today.getFullYear() ? ' ' + d.getFullYear() : ''}${isNow ? ' · ' + moonMood(today) : ''}`;
        sec = { key, label, items: [] }; out.push(sec);
      }
      sec.items.push(it);
    });
    return out;
  }, [shown, today]);

  // The timeline renders a few months at a time; earlier pages load on tap,
  // so a long-kept grimoire does not mount hundreds of entries at once.
  const [monthsVisible, setMonthsVisible] = useState(3);
  const visibleMonths = useMemo(() => months.slice(0, monthsVisible), [months, monthsVisible]);

  const typeLabel = (type?: string) => journalEntryTypes.find(t => t.id === type)?.label || 'Note';
  const openEntry = (it: Item) => {
    Haptics.selectionAsync();
    if (it.kind === 'ritual' && it.ritualId) router.push({ pathname: '/journal-entry/[id]' as any, params: { id: it.id, ritualId: it.ritualId } });
    else router.push({ pathname: '/journal-entry/[id]' as any, params: { id: it.id } });
  };

  const renderEntry = (it: Item, i: number, last: boolean) => {
    const d = new Date(it.date);
    const accent = accentFor(it.kind, it.type);
    const catColor = it.category ? (categoryColors[it.category] || C.lavender) : C.lavender;
    const sky = skyParts(it.date, it.cosmic);
    const notes = (it.notes || '').trim();
    const kindLabel = it.kind === 'ritual' ? 'RITUAL' : typeLabel(it.type).toUpperCase();
    const page = (
      <Pressable onPress={() => openEntry(it)} accessibilityRole="button" accessibilityLabel={`${it.title}, ${it.kind === 'ritual' ? 'ritual' : typeLabel(it.type)} entry`}>
        <LinearGradient colors={['#2E1957', '#22113F']} start={{ x: 0.2, y: 0 }} end={{ x: 0.9, y: 1 }} style={pg.page}>
          <View style={pg.inner} pointerEvents="none" />
          <View style={pg.top}>
            <Text style={[pg.when, { color: accent }]} numberOfLines={1}>{WD[d.getDay()]}, {MONTHS[d.getMonth()].slice(0, 3).toUpperCase()} {d.getDate()} · {kindLabel}</Text>
            {it.kind === 'ritual' ? <View style={[pg.catDot, { backgroundColor: catColor }]} /> : null}
            <View style={{ flex: 1 }} />
            <Moon size={18} date={new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21)} />
          </View>
          <Text style={pg.title} numberOfLines={2}>{it.title}</Text>
          <LinearGradient colors={['rgba(227,201,138,0.5)', 'rgba(227,201,138,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={pg.rule} />
          {notes ? (
            <Text style={pg.notes} numberOfLines={3}>
              <Text style={pg.dropCap}>{notes.charAt(0)}</Text>{notes.slice(1)}
            </Text>
          ) : null}
          {it.moods.length > 0 ? <Text style={pg.mood} numberOfLines={1}>{it.moods.slice(0, 3).join(' · ')}</Text> : null}
          <View style={[pg.foot, it.kind === 'ritual' ? { paddingRight: 26 } : null]}>
            {it.tags && it.tags.length > 0 ? <Text style={pg.tags} numberOfLines={1}>{it.tags.slice(0, 3).map(t => `#${t}`).join('  ')}</Text> : null}
            <View style={{ flex: 1 }} />
            <Text style={pg.sky} numberOfLines={1}>✦ {sky.join(' · ')}</Text>
          </View>
          {it.kind === 'ritual' ? (
            <View style={pg.seal}><Spark size={13} color="#F7D9D9" /></View>
          ) : null}
        </LinearGradient>
      </Pressable>
    );
    return (
      <View key={it.id} style={{ marginBottom: last ? 4 : 18 }}>
        {it.kind === 'personal'
          ? <SwipeableRow onDelete={() => { deleteStandaloneEntry(it.id); Haptics.selectionAsync(); }} style={{ marginBottom: 0, borderRadius: 8 }} contentStyle={{ backgroundColor: 'transparent' }}>{page}</SwipeableRow>
          : page}
      </View>
    );
  };

  const whisperQ = tonightsWhisper(today);
  const beginWhisper = () => { Haptics.selectionAsync(); router.push({ pathname: '/write-journal', params: { prompt: whisperQ } }); };
  // Once tonight's whisper has an entry, the question steps aside.
  const whisperAnswered = standaloneEntries.some(e =>
    e.prompt === whisperQ && new Date(e.date).toDateString() === today.toDateString()
  );

  const header = (
    <>
      <View style={[s.header, pinned]}>
        <Cap>Book of nights · {everything.length} {everything.length === 1 ? 'entry' : 'entries'}</Cap>
        <View style={s.titleRow}>
          <Text style={s.title} numberOfLines={1}>Journal</Text>
          <View style={s.headerBtns}>
            <IconBtn icon="search" label={showSearch ? 'Close search' : 'Search entries'} active={showSearch}
              onPress={() => { setShowSearch(v => !v); if (showSearch) setSearchQuery(''); Haptics.selectionAsync(); }} />
            <IconBtn icon={viewMode === 'calendar' ? 'view-agenda' : 'calendar-month'} label={viewMode === 'calendar' ? 'Back to timeline' : 'Month of nights written'} active={viewMode === 'calendar'}
              onPress={() => { setViewMode(v => v === 'timeline' ? 'calendar' : 'timeline'); Haptics.selectionAsync(); }} />
            <Pressable style={s.write} accessibilityRole="button" accessibilityLabel="Write a new entry" onPress={() => { router.push('/write-journal'); Haptics.selectionAsync(); }}>
              <Feather size={14} color={C.ink} />
              <Text style={s.writeText}>Write</Text>
            </Pressable>
          </View>
        </View>
      </View>
      <HeaderFade />
    </>
  );

  // Whole journal empty.
  if (ritualEntries.length === 0 && standaloneEntries.length === 0) {
    return (
      <GradientScreen>
        {header}
        <View style={s.emptyWrap}>
          <View style={s.emptyMoon}>
            <Moon size={150} hero phaseIndex={1} />
            <View style={{ position: 'absolute', right: 2, top: 14 }}><Spark size={12} color="#F7EEF9" /></View>
            <View style={{ position: 'absolute', left: -6, bottom: 26 }}><Spark size={9} color={C.gold} /></View>
          </View>
          <Text style={s.emptyTitle}>Your journal awaits</Text>
          <Text style={s.emptyText}>Rituals, dreams, signs and small realisations. Catch them before they fade.</Text>
          <Pressable style={s.emptyBtn} onPress={() => router.push('/write-journal')}>
            <Feather size={15} color={C.gold} /><Text style={s.emptyBtnText}>Write your first entry</Text>
          </Pressable>
        </View>
      </GradientScreen>
    );
  }

  const activeChip = chips.find(c => c.key === filter);

  return (
    <GradientScreen>
      {header}
      <View style={{ flex: 1 }}>
      <View style={s.scrim} pointerEvents="none" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {showSearch ? (
          <View style={s.search}>
            <MaterialIcons name="search" size={17} color={C.textMuted} />
            <TextInput style={s.searchInput} value={searchQuery} onChangeText={setSearchQuery} placeholder="Search words, moods, tags…" placeholderTextColor={C.placeholder} autoFocus returnKeyType="search" />
            <Pressable onPress={() => { setShowSearch(false); setSearchQuery(''); }} hitSlop={8}><MaterialIcons name="close" size={16} color={C.textMuted} /></Pressable>
          </View>
        ) : null}

        <Text style={s.subtitle}>Whispers, dreams & small magics</Text>
        {!showSearch && viewMode === 'timeline' ? <MoonArc entryDates={everything.map(i => i.date)} /> : null}

        {/* Stays put across filters and empty categories, so the page never jumps. */}
        {!showSearch && viewMode === 'timeline' ? (
          whisperAnswered ? (
            <View style={[s.whisper, { paddingVertical: 12 }]}>
              <View style={s.whisperTop}>
                <MaterialIcons name="check" size={13} color={C.gold} />
                <Text style={s.whisperCap}>TONIGHT'S WHISPER · ANSWERED</Text>
              </View>
            </View>
          ) : (
          <View style={s.whisper}>
            <View style={s.whisperTop}>
              <Feather size={13} color={C.gold} />
              <Text style={s.whisperCap}>TONIGHT'S WHISPER</Text>
            </View>
            <View style={s.whisperRow}>
            <Text style={s.whisperQ}>{whisperQ}</Text>
            <Pressable style={s.whisperBtn} accessibilityRole="button" accessibilityLabel={`Answer tonight's whisper: ${whisperQ}`} onPress={beginWhisper}>
              <Text style={s.whisperBtnText}>Answer in your journal</Text>
              <MaterialIcons name="arrow-forward" size={15} color={C.ink} />
            </Pressable>
            </View>
          </View>
          )
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.chips} accessibilityRole="tablist">
          {chips.map(c => {
            const on = filter === c.key;
            return (
              <Pressable key={c.key} style={[s.chip, on ? s.chipOn : null]} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${c.label}, ${c.n} ${c.n === 1 ? 'entry' : 'entries'}`} onPress={() => { setFilter(c.key); Haptics.selectionAsync(); }}>
                {c.key === 'all' ? <Spark size={8} color={on ? C.ink : C.textMuted} /> : c.key === 'rituals' ? <Candle size={11} /> : on ? null : <KindIcon kind="personal" type={(c as any).type} />}
                <Text style={[s.chipText, on ? s.chipTextOn : null]}>{c.label} · {c.n}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: 18 }}>
          {viewMode === 'calendar' ? <CalendarView entryDates={everything.map(i => i.date)} /> : null}

          {shown.length === 0 ? ((() => {
            const q = searchQuery.trim();
            const t = filter.startsWith('type:') ? journalEntryTypes.find(x => x.id === filter.slice(5)) : undefined;
            const word = t ? t.label.toLowerCase() : '';
            const plural = word ? (word.endsWith('s') ? word : word + 's') : 'entries';
            const article = /^[aeiou]/.test(word) ? 'an' : 'a';
            return (
              <View style={s.filterEmpty}>
                <Moon size={64} phaseIndex={1} />
                <Text style={s.filterEmptyTitle}>
                  {q ? 'Nothing matches' : filter === 'rituals' ? 'No rituals logged yet' : `No ${plural} written yet`}
                </Text>
                <Text style={s.filterEmptyText}>
                  {q ? `Nothing in your pages holds "${q}".`
                    : filter === 'rituals' ? 'When you log a ritual, its page is kept here.'
                    : (t && EMPTY_COPY[t.id]) || `Nothing filed under ${plural} yet. The next one starts here.`}
                </Text>
                {!q ? (
                  filter === 'rituals' ? (
                    <Pressable style={s.emptyBtn} onPress={() => router.push('/(tabs)/rituals')}>
                      <Candle size={14} /><Text style={s.emptyBtnText}>Open your schedule</Text>
                    </Pressable>
                  ) : (
                    <Pressable style={s.emptyBtn} onPress={() => router.push(t ? { pathname: '/write-journal', params: { type: t.id } } : '/write-journal')}>
                      <Feather size={15} color={C.gold} /><Text style={s.emptyBtnText}>{t ? `Write ${article} ${word}` : 'Write an entry'}</Text>
                    </Pressable>
                  )
                ) : null}
              </View>
            );
          })()
          ) : viewMode === 'timeline' ? visibleMonths.map(sec => (
            <View key={sec.key}>
              <View style={s.orn}>
                <Spark />
                <Text style={s.ornText}>{sec.label.toUpperCase()}</Text>
                <View style={s.ornLine} />
              </View>
              {sec.items.map((it, i) => renderEntry(it, i, i === sec.items.length - 1))}
            </View>
          )).concat(months.length > monthsVisible ? [
            <Pressable key="earlier" style={s.earlierBtn} onPress={() => setMonthsVisible(n => n + 6)}>
              <Text style={s.earlierText}>Turn back the pages</Text>
            </Pressable>
          ] : []) : shown.slice(0, 30).map((it, i, arr) => renderEntry(it, i, i === arr.length - 1))}
        </View>
      </ScrollView>
      </View>
    </GradientScreen>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
  title: { flexShrink: 1, fontFamily: F.display, fontSize: 36, lineHeight: 42, color: C.textStrong },
  subtitle: { fontFamily: F.displayItalic, fontSize: 16, color: C.textSoft, marginHorizontal: 18, marginTop: 18 },
  headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  write: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 14, height: 38 },
  writeText: { fontFamily: F.sansSemi, fontSize: 13.5, color: C.ink },

  // Dims the starfield and constellation lines behind the reading column.
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(30,14,60,0.62)' },

  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginTop: 18, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardSolid },
  searchInput: { flex: 1, fontFamily: F.sans, fontSize: 14, color: C.text, padding: 0 },

  whisper: { marginHorizontal: 18, marginTop: 14, paddingHorizontal: 18, paddingVertical: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(227,201,138,0.32)', backgroundColor: 'rgba(66,36,104,0.85)' },
  whisperTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  whisperCap: { fontFamily: F.sansMedium, fontSize: 10.5, letterSpacing: 1.6, color: C.gold },
  whisperRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16, rowGap: 12, marginTop: 8 },
  whisperQ: { flexGrow: 1, flexShrink: 1, flexBasis: 230, fontFamily: F.displayItalic, fontSize: 21, lineHeight: 27, color: C.textStrong },
  whisperBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 16, height: 36 },
  whisperBtnText: { fontFamily: F.sansSemi, fontSize: 13, color: C.ink },

  chips: { flexDirection: 'row', paddingHorizontal: 18, gap: 8, paddingTop: 16, paddingBottom: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239,228,242,0.20)', backgroundColor: 'rgba(239,228,242,0.05)', paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { borderColor: C.lavender, backgroundColor: C.lavender },
  chipText: { fontFamily: F.sans, fontSize: 13, color: C.textSoft, fontVariant: ['lining-nums'] },
  chipTextOn: { fontFamily: F.sansSemi, color: C.ink },

  orn: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 16 },
  ornText: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.7, color: C.goldDeep },
  ornLine: { flex: 1, height: 1, backgroundColor: 'rgba(227,201,138,0.22)' },
  earlierBtn: { alignSelf: 'center', marginTop: 18, marginBottom: 6, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(227,201,138,0.3)' },
  earlierText: { fontFamily: 'Georgia', fontStyle: 'italic', fontSize: 13, color: '#E3C98A', letterSpacing: 0.3 },

  entry: { flexDirection: 'row', gap: 12 },
  gutter: { width: 38, alignItems: 'center', paddingTop: 2 },
  gNum: { fontFamily: F.display, fontSize: 26, lineHeight: 28, color: C.textStrong, fontVariant: ['lining-nums'] },
  gDay: { fontFamily: F.sansMedium, fontSize: 10.5, letterSpacing: 1.2, color: C.textSoft, marginTop: 1 },
  thread: { flex: 1, width: 1, marginTop: 6, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(239,228,242,0.18)' },
  entryBody: { paddingBottom: 4 },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  kindText: { fontFamily: F.sansSemi, fontSize: 10.5, letterSpacing: 1.5 },
  catDot: { width: 6, height: 6, borderRadius: 3, marginLeft: 2 },
  entryTitle: { fontFamily: F.display, fontSize: 23, lineHeight: 28, color: C.textStrong, marginTop: 5 },
  entryNotes: { fontFamily: F.display, fontSize: 16.5, lineHeight: 23, color: C.textSoft, marginTop: 5 },
  mood: { fontFamily: F.displayItalic, fontSize: 15.5, color: C.textSoft, marginTop: 9 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 },
  tag: { borderRadius: 8, backgroundColor: 'rgba(217,194,232,0.12)', paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontFamily: F.sans, fontSize: 12, color: C.lavender },
  stamp: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  stampText: { flexShrink: 1, fontFamily: F.sans, fontSize: 12, color: C.goldDeep, letterSpacing: 0.2 },
  rule: { height: 1, backgroundColor: 'rgba(239,228,242,0.12)', marginTop: 18, marginBottom: 18 },

  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, paddingBottom: 110, gap: 10 },
  emptyMoon: { width: 150, height: 150, marginBottom: 18 },
  emptyTitle: { fontFamily: F.displayItalic, fontSize: 30, color: C.textStrong, textAlign: 'center', marginTop: 14 },
  emptyText: { fontFamily: F.displayItalic, fontSize: 18, lineHeight: 25, color: C.textSoft, textAlign: 'center' },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(227,201,138,0.55)', backgroundColor: 'rgba(227,201,138,0.08)', paddingHorizontal: 20, paddingVertical: 12 },
  emptyBtnText: { fontFamily: F.sansMedium, fontSize: 14.5, color: C.goldPale },
  filterEmpty: { alignItems: 'center', paddingTop: 34, gap: 8, paddingHorizontal: 12 },
  filterEmptyTitle: { fontFamily: F.displayItalic, fontSize: 24, color: C.textStrong, textAlign: 'center', marginTop: 12 },
  filterEmptyText: { fontFamily: F.display, fontSize: 17, lineHeight: 24, color: C.textSoft, textAlign: 'center', maxWidth: 360 },
});

// Entry pages (Journal design: moon arc + night-ink pages)
const pg = StyleSheet.create({
  // Night-ink pages: plum paper, gold ink, a thin gold double border.
  page: { borderRadius: 18, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16, borderWidth: 1, borderColor: 'rgba(227,201,138,0.28)' },
  inner: { position: 'absolute', left: 4, right: 4, top: 4, bottom: 4, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(227,201,138,0.14)' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  when: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.6, flexShrink: 1 },
  catDot: { width: 6, height: 6, borderRadius: 3 },
  title: { fontFamily: F.display, fontSize: 26, lineHeight: 30, color: '#FBF4FD', marginTop: 8 },
  rule: { height: 1, marginTop: 10, marginBottom: 10 },
  notes: { fontFamily: F.display, fontSize: 16.5, lineHeight: 23, color: C.textSoft },
  dropCap: { fontFamily: F.displaySemi, fontSize: 34, lineHeight: 34, color: C.gold },
  mood: { fontFamily: F.displayItalic, fontSize: 14.5, color: '#B9AACB', marginTop: 10 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  tags: { fontFamily: F.sans, fontSize: 11, color: C.goldDeep, flexShrink: 1 },
  sky: { fontFamily: F.sans, fontSize: 10.5, color: C.goldDeep, flexShrink: 1, textAlign: 'right' },
  seal: { position: 'absolute', right: -8, bottom: -10, width: 36, height: 36, borderRadius: 18, backgroundColor: '#8A2440', borderWidth: 2, borderColor: '#6A1630', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } },
});

const cal = StyleSheet.create({
  card: { backgroundColor: C.cardSolid, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, padding: 16, marginTop: 14 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  month: { fontFamily: F.display, fontSize: 24, color: C.textStrong },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(227,201,138,0.45)', paddingHorizontal: 10, paddingVertical: 4 },
  streakText: { fontFamily: F.sansMedium, fontSize: 11.5, color: C.goldPale },
  row: { flexDirection: 'row', marginBottom: 6 },
  dow: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 10.5, color: C.cap },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dayHas: { backgroundColor: C.lavender },
  dayToday: { borderWidth: 1.5, borderColor: C.gold },
  num: { fontFamily: F.sans, fontSize: 13, color: C.textSoft },
  foot: { fontFamily: F.displayItalic, fontSize: 15, color: C.textMuted, textAlign: 'center', marginTop: 10 },
});
