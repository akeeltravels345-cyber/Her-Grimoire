import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import GradientScreen from '../../components/GradientScreen';
import { useApp } from '../../contexts/AppContext';
import { getRecentActivity } from '../../services/mockData';
import SwipeableRow from '../../components/SwipeableRow';
import { F, C, Cap, Spark, Moon, moonLight } from '../../components/rd';

// Filter chips: All, Rituals, then one per personal entry type (Dream, Reflection…).
type Filter = 'all' | 'rituals' | `type:${string}`;
type ViewMode = 'timeline' | 'calendar';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

// A question for tonight, by the moon's phase.
const WHISPERS = [
  'What would you plant if nothing could stop it growing?',
  'What small thing is already reaching toward the light?',
  'Where do you need to choose, and choose today?',
  'What is the waxing moon asking you to notice?',
  'What is fully in bloom in your life right now?',
  'What are you grateful the season gave you?',
  'What are you ready to set down?',
  'What does rest look like for you tonight?',
];

function phaseIndex(d: Date): number {
  const { frac, waxing } = moonLight(d);
  if (frac <= 0.03) return 0;
  if (frac >= 0.97) return 4;
  if (waxing) return frac < 0.4 ? 1 : frac < 0.6 ? 2 : 3;
  return frac > 0.6 ? 5 : frac > 0.4 ? 6 : 7;
}
function moonMood(d: Date): string {
  const i = phaseIndex(d);
  return i === 0 ? 'the moon is new' : i === 4 ? 'the moon is full' : i < 4 ? 'the moon is waxing' : 'the moon is waning';
}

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
  if (type === 'insight') return <Spark size={10} color={C.gold} />;
  return <Feather />;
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

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function JournalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { rituals, categoryColors, standaloneEntries, deleteStandaloneEntry, journalEntryTypes } = useApp();

  const ritualEntries = getRecentActivity(rituals);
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

  const typeLabel = (type?: string) => journalEntryTypes.find(t => t.id === type)?.label || 'Note';
  const openEntry = (it: Item) => {
    Haptics.selectionAsync();
    if (it.kind === 'ritual' && it.ritualId) router.push({ pathname: '/journal-entry/[id]' as any, params: { id: it.id, ritualId: it.ritualId } });
    else router.push({ pathname: '/journal-entry/[id]' as any, params: { id: it.id } });
  };

  const renderEntry = (it: Item, i: number, last: boolean) => {
    const d = new Date(it.date);
    const dream = it.kind === 'personal' && it.type === 'dream';
    const catColor = it.category ? (categoryColors[it.category] || C.lavender) : C.lavender;
    const body = (
      <Pressable onPress={() => openEntry(it)} style={[s.entryBody, dream ? s.dreamCard : null]}>
        {dream ? <View style={s.bookmark} /> : null}
        <View style={s.kindRow}>
          <KindIcon kind={it.kind} type={it.type} />
          <Text style={[s.kindText, it.kind === 'ritual' ? { color: C.goldDeep } : null]}>{it.kind === 'ritual' ? 'RITUAL' : typeLabel(it.type).toUpperCase()}</Text>
          {it.kind === 'ritual' ? <View style={[s.catDot, { backgroundColor: catColor }]} /> : null}
        </View>
        <Text style={[s.entryTitle, dream ? { fontFamily: F.displayItalic } : null]} numberOfLines={2}>{it.title}</Text>
        {it.notes ? <Text style={[s.entryNotes, dream ? { fontFamily: F.displayItalic } : null]} numberOfLines={3}>{it.notes}</Text> : null}
        {it.moods.length > 0 ? (
          <View style={s.moodRow}>{it.moods.slice(0, 3).map(m => <Text key={m} style={s.mood}>{m}</Text>)}</View>
        ) : null}
        {it.tags && it.tags.length > 0 ? (
          <View style={s.moodRow}>{it.tags.slice(0, 3).map(t => <Text key={t} style={s.tag}>#{t}</Text>)}</View>
        ) : null}
        {it.cosmic ? (
          <View style={s.stamp}><Spark size={7} /><Text style={s.stampText} numberOfLines={1}>{it.cosmic}</Text></View>
        ) : null}
      </Pressable>
    );
    return (
      <View key={it.id} style={s.entry}>
        <View style={s.gutter}>
          <Text style={s.gNum}>{d.getDate()}</Text>
          <Text style={s.gDay}>{WD[d.getDay()]}</Text>
          <Moon size={14} date={new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21)} style={{ marginTop: 6 }} />
          {!last ? <View style={s.thread} /> : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          {it.kind === 'personal'
            ? <SwipeableRow onDelete={() => { deleteStandaloneEntry(it.id); Haptics.selectionAsync(); }} style={{ marginBottom: 0, borderRadius: 18 }} contentStyle={{ backgroundColor: 'transparent' }}>{body}</SwipeableRow>
            : body}
          {!last && !dream ? <View style={s.rule} /> : null}
        </View>
      </View>
    );
  };

  const header = (
    <View style={s.header}>
      <Cap>Book of nights · {everything.length} {everything.length === 1 ? 'entry' : 'entries'}</Cap>
      <View style={s.titleRow}>
        <Text style={s.title}>Journal</Text>
        <View style={s.headerBtns}>
          <Pressable style={[s.circle, showSearch ? s.circleOn : null]} hitSlop={6} onPress={() => { setShowSearch(v => !v); if (showSearch) setSearchQuery(''); Haptics.selectionAsync(); }}>
            <MaterialIcons name="search" size={19} color={C.text} />
          </Pressable>
          <Pressable style={[s.circle, viewMode === 'calendar' ? s.circleOn : null]} hitSlop={6} onPress={() => { setViewMode(v => v === 'timeline' ? 'calendar' : 'timeline'); Haptics.selectionAsync(); }}>
            <MaterialIcons name="calendar-month" size={18} color={viewMode === 'calendar' ? C.gold : C.text} />
          </Pressable>
          <Pressable style={s.write} onPress={() => { router.push('/write-journal'); Haptics.selectionAsync(); }}>
            <Feather size={14} color={C.ink} />
            <Text style={s.writeText}>Write</Text>
          </Pressable>
        </View>
      </View>
      <Text style={s.subtitle}>Whispers, dreams & small magics</Text>
    </View>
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
          <Text style={s.emptyText}>Rituals, dreams, signs and small realisations — catch them before they fade.</Text>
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
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {showSearch ? (
          <View style={s.search}>
            <MaterialIcons name="search" size={17} color={C.textMuted} />
            <TextInput style={s.searchInput} value={searchQuery} onChangeText={setSearchQuery} placeholder="Search words, moods, tags…" placeholderTextColor={C.placeholder} autoFocus returnKeyType="search" />
            <Pressable onPress={() => { setShowSearch(false); setSearchQuery(''); }} hitSlop={8}><MaterialIcons name="close" size={16} color={C.textMuted} /></Pressable>
          </View>
        ) : null}

        {!showSearch && viewMode === 'timeline' && shown.length > 0 ? (
          <Pressable style={s.whisper} onPress={() => router.push('/write-journal')}>
            <View style={s.whisperIcon}><Feather size={15} color={C.gold} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.whisperCap}>TONIGHT'S WHISPER</Text>
              <Text style={s.whisperQ}>{WHISPERS[phaseIndex(today)]}</Text>
              <Text style={s.whisperGo}>Begin writing →</Text>
            </View>
          </Pressable>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={{ flexGrow: 0 }}>
          {chips.map(c => {
            const on = filter === c.key;
            return (
              <Pressable key={c.key} style={[s.chip, on ? s.chipOn : null]} onPress={() => { setFilter(c.key); Haptics.selectionAsync(); }}>
                {c.key === 'all' ? <Spark size={8} color={on ? C.gold : C.textMuted} /> : c.key === 'rituals' ? <Candle size={11} /> : <KindIcon kind="personal" type={(c as any).type} />}
                <Text style={[s.chipText, on ? s.chipTextOn : null]}>{c.label}{c.n ? ` · ${c.n}` : ''}</Text>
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
                <View style={s.emptyMoon}>
                  <Moon size={150} hero phaseIndex={1} />
                  <View style={{ position: 'absolute', right: 2, top: 14 }}><Spark size={12} color="#F7EEF9" /></View>
                  <View style={{ position: 'absolute', left: -6, bottom: 26 }}><Spark size={9} color={C.gold} /></View>
                </View>
                <Text style={s.emptyTitle}>
                  {q ? 'Nothing matches' : filter === 'rituals' ? 'No rituals logged yet' : `No ${plural} written yet`}
                </Text>
                <Text style={s.emptyText}>
                  {q ? `Nothing in your pages holds "${q}".`
                    : filter === 'rituals' ? 'When you log a ritual, its page is kept here.'
                    : 'Nothing here yet. Switch tabs, or catch the next one before it fades.'}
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
          ) : viewMode === 'timeline' ? months.map(sec => (
            <View key={sec.key}>
              <View style={s.orn}>
                <Spark />
                <Text style={s.ornText}>{sec.label.toUpperCase()}</Text>
                <View style={s.ornLine} />
              </View>
              {sec.items.map((it, i) => renderEntry(it, i, i === sec.items.length - 1))}
            </View>
          )) : shown.slice(0, 30).map((it, i, arr) => renderEntry(it, i, i === arr.length - 1))}
        </View>
      </ScrollView>
    </GradientScreen>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  title: { fontFamily: F.display, fontSize: 44, lineHeight: 50, color: C.textStrong },
  subtitle: { fontFamily: F.displayItalic, fontSize: 16, color: C.textSoft, marginTop: -2 },
  headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circle: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, alignItems: 'center', justifyContent: 'center' },
  circleOn: { borderColor: 'rgba(227,201,138,0.5)', backgroundColor: 'rgba(227,201,138,0.10)' },
  write: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 14, height: 38 },
  writeText: { fontFamily: F.sansSemi, fontSize: 13.5, color: C.ink },

  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardSolid },
  searchInput: { flex: 1, fontFamily: F.sans, fontSize: 14, color: C.text, padding: 0 },

  whisper: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 18, marginTop: 14, padding: 16, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(227,201,138,0.38)', backgroundColor: 'rgba(60,32,92,0.55)' },
  whisperIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(227,201,138,0.12)', alignItems: 'center', justifyContent: 'center' },
  whisperCap: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.6, color: C.goldDeep },
  whisperQ: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 24, color: C.textStrong, marginTop: 4 },
  whisperGo: { fontFamily: F.sansMedium, fontSize: 12.5, color: C.gold, marginTop: 8 },

  chips: { paddingHorizontal: 18, gap: 8, paddingTop: 16, paddingBottom: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { borderColor: 'rgba(227,201,138,0.6)', backgroundColor: 'rgba(227,201,138,0.10)' },
  chipText: { fontFamily: F.sans, fontSize: 13, color: C.textSoft },
  chipTextOn: { fontFamily: F.sansMedium, color: C.goldPale },

  orn: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 16 },
  ornText: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.7, color: C.goldDeep },
  ornLine: { flex: 1, height: 1, backgroundColor: 'rgba(227,201,138,0.22)' },

  entry: { flexDirection: 'row', gap: 12 },
  gutter: { width: 36, alignItems: 'center', paddingTop: 2 },
  gNum: { fontFamily: F.display, fontSize: 26, lineHeight: 28, color: C.textStrong, fontVariant: ['lining-nums'] },
  gDay: { fontFamily: F.sansMedium, fontSize: 9, letterSpacing: 1.2, color: C.cap, marginTop: 1 },
  thread: { flex: 1, width: 1, marginTop: 6, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(239,228,242,0.18)' },
  entryBody: { paddingBottom: 4 },
  dreamCard: { padding: 16, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(217,194,232,0.35)', backgroundColor: 'rgba(66,44,120,0.62)', marginBottom: 18 },
  bookmark: { position: 'absolute', top: -1, right: 16, width: 12, height: 20, backgroundColor: C.lavender, opacity: 0.85, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  kindText: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.5, color: C.cap },
  catDot: { width: 5, height: 5, borderRadius: 3, marginLeft: 2 },
  entryTitle: { fontFamily: F.display, fontSize: 23, lineHeight: 28, color: C.textStrong, marginTop: 5 },
  entryNotes: { fontFamily: F.display, fontSize: 16.5, lineHeight: 23, color: C.textSoft, marginTop: 5 },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  mood: { fontFamily: F.displayItalic, fontSize: 15, color: C.textSoft, textDecorationLine: 'underline', textDecorationColor: 'rgba(239,228,242,0.35)' },
  tag: { fontFamily: F.sans, fontSize: 12, color: C.lavender },
  stamp: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginTop: 10, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(227,201,138,0.45)' },
  stampText: { fontFamily: F.sans, fontSize: 10.5, color: C.gold, letterSpacing: 0.3 },
  rule: { height: 1, backgroundColor: C.hair, marginTop: 18, marginBottom: 18 },

  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, paddingBottom: 110, gap: 10 },
  filterEmpty: { alignItems: 'center', paddingTop: 56, gap: 10, paddingHorizontal: 12 },
  emptyMoon: { width: 150, height: 150, marginBottom: 18 },
  emptyTitle: { fontFamily: F.displayItalic, fontSize: 30, color: C.textStrong, textAlign: 'center', marginTop: 14 },
  emptyText: { fontFamily: F.displayItalic, fontSize: 18, lineHeight: 25, color: C.textSoft, textAlign: 'center' },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(227,201,138,0.55)', backgroundColor: 'rgba(227,201,138,0.08)', paddingHorizontal: 20, paddingVertical: 12 },
  emptyBtnText: { fontFamily: F.sansMedium, fontSize: 14.5, color: C.goldPale },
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
