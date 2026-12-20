// Reschedule a ritual: a week of nights with each day's ruling planet and
// moon, the kindest night starred, and a full date picker as a fallback.
import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, Pressable, Modal, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { F, C, Moon, Spark } from './index';
import { PrimaryBtn, WEEKDAYS, MON_SHORT, dayPlanet, longDate } from './kit';
import PlanetVisual from '../PlanetVisual';
import SimpleDatePicker from '../SimpleDatePicker';
import { nextFullMoon, nextNewMoon } from '../../utils/moonPhase';

// Which planet's day suits which kind of working (matched against the ritual's
// category, name and intention).
const PLANET_KEYWORDS: Record<string, string[]> = {
  sun: ['success', 'vitality', 'health', 'healing', 'confidence', 'fame', 'career', 'leadership'],
  moon: ['dream', 'intuition', 'psychic', 'divination', 'emotion', 'fertility', 'cleans', 'moon'],
  mars: ['courage', 'protect', 'strength', 'banish', 'hex', 'cut', 'fight', 'energy', 'motivation'],
  mercury: ['road', 'open', 'communicat', 'travel', 'study', 'business', 'contract', 'luck', 'opportunit', 'crossroad'],
  jupiter: ['money', 'wealth', 'prosper', 'abundance', 'growth', 'legal', 'job', 'expan', 'honey'],
  venus: ['love', 'glamour', 'beauty', 'romance', 'friend', 'harmony', 'attract', 'self-love', 'rose'],
  saturn: ['bind', 'boundar', 'discipline', 'banish', 'protect', 'ward', 'release', 'ending', 'shadow'],
};
const PLANET_THEME: Record<string, string> = {
  sun: 'Sun brings success and vitality',
  moon: 'The Moon rules intuition and dreams',
  mars: 'Mars lends courage and protection',
  mercury: 'Mercury rules the crossroads',
  jupiter: 'Jupiter rules wealth and growth',
  venus: 'Venus rules love and beauty',
  saturn: 'Saturn rules boundaries and banishing',
};
const ORD = (n: number) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function moonNote(day: Date): string | null {
  // True astronomical instants, read as local dates.
  const probe = new Date(startOfDay(day).getTime() - 2 * 86400e3);
  const full = nextFullMoon(probe); const nm = nextNewMoon(probe);
  if (sameDay(full, day)) return 'under the full moon';
  if (sameDay(new Date(full.getTime() - 86400e3), day)) return 'on the eve of the full moon';
  if (sameDay(nm, day)) return 'at the new moon';
  return null;
}

export interface RescheduleSheetProps {
  visible: boolean;
  ritualName: string;
  /** category name, intention and so on, used to find the kindest night */
  hint: string;
  /** what the ritual is called in the suggestion, e.g. "road openers" */
  kindLabel?: string;
  scheduledDate?: string;
  overdue?: boolean;
  /** the ritual was already done: this picks the night it's cast again */
  done?: boolean;
  onClose: () => void;
  onConfirm: (date: Date) => void;
}

export default function RescheduleSheet({ visible, ritualName, hint, kindLabel, scheduledDate, overdue, done, onClose, onConfirm }: RescheduleSheetProps) {
  const insets = useSafeAreaInsets();
  const today = startOfDay(new Date());
  const first = overdue ? today : new Date(today.getTime() + 86400e3);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)), [first.getTime()]);

  const text = hint.toLowerCase();
  const scores = days.map(d => {
    const key = dayPlanet(d).key;
    let s = (PLANET_KEYWORDS[key] || []).reduce((n, k) => n + (text.includes(k) ? 2 : 0), 0);
    if (moonNote(d) && /(abundance|money|love|manifest|charg|harvest|gratitude|glamour|open)/.test(text)) s += 1;
    return s;
  });
  const top = Math.max(...scores);
  const starred = new Set(top > 0 ? days.map((d, i) => (scores[i] >= top - 0 && scores[i] > 0 ? i : -1)).filter(i => i >= 0) : []);
  const bestIdx = top > 0 ? scores.indexOf(top) : -1;

  const [picked, setPicked] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  useEffect(() => { if (visible) { setPicked(bestIdx >= 0 ? days[bestIdx] : null); setShowPicker(false); } }, [visible]);

  const sel = picked;
  const selIdx = sel ? days.findIndex(d => sameDay(d, sel)) : -1;
  const p = sel ? dayPlanet(sel) : null;
  const note = sel ? moonNote(sel) : null;
  const suggestion = sel && p
    ? `${PLANET_THEME[p.key] || `${p.name} rules the day`}. ${WEEKDAYS[sel.getDay()]} the ${ORD(sel.getDate())}${note ? `, ${note},` : ''} ${scores[selIdx] > 0 || selIdx < 0 ? `is kind to ${kindLabel || 'this working'}` : `is ${note ? 'a strong' : 'a quiet'} night for it`}.`
    : null;

  const sched = scheduledDate ? new Date(scheduledDate) : null;
  const subline = sched
    ? done
      ? `Last done on ${WEEKDAYS[sched.getDay()]} the ${ORD(sched.getDate())}. Choose the night to cast it again.`
      : overdue
      ? `It slipped past on ${WEEKDAYS[sched.getDay()]} the ${ORD(sched.getDate())}. Choose a new night.`
      : `Set for ${WEEKDAYS[sched.getDay()]} the ${ORD(sched.getDate())}. Choose a new night.`
    : 'Choose a night for it.';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose}>
        <Pressable style={[s.sheet, { paddingBottom: insets.bottom + 20 }]} onPress={() => {}}>
          <View style={s.handle} />
          <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
            <Text style={s.eyebrow}>RESCHEDULE</Text>
            <Text style={s.title} numberOfLines={2}>{ritualName}</Text>
            <Text style={s.sub}>{subline}</Text>

            <View style={s.week}>
              {days.map((d, i) => {
                const on = sel ? sameDay(d, sel) : false;
                return (
                  <Pressable key={i} style={[s.day, on ? s.dayOn : null]} onPress={() => { setPicked(d); setShowPicker(false); Haptics.selectionAsync(); }}>
                    {starred.has(i) ? <View style={s.star}><Spark size={12} /></View> : null}
                    <Text style={[s.dow, on ? { color: C.textStrong } : null]}>{WEEKDAYS[d.getDay()].slice(0, 3)}</Text>
                    <Text style={[s.num, on ? { color: C.goldPale } : null]}>{d.getDate()}</Text>
                    <View style={{ height: 18, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
                      <PlanetVisual planetKey={dayPlanet(d).key} size={15} showGlow={false} />
                    </View>
                    <View style={{ marginTop: 6 }}><Moon size={16} date={new Date(d.getTime() + 21 * 3600e3)} /></View>
                  </Pressable>
                );
              })}
            </View>

            {suggestion ? (
              <View style={s.note}>
                <Spark size={12} />
                <Text style={s.noteText}>{suggestion}</Text>
              </View>
            ) : null}

            <Pressable style={s.other} onPress={() => { setShowPicker(v => !v); if (!sel || selIdx >= 0) setPicked(sel || days[6]); }}>
              <MaterialIcons name="event" size={18} color={C.gold} />
              <Text style={s.otherText}>{sel && selIdx < 0 ? longDate(sel) : 'Pick another date…'}</Text>
              <MaterialIcons name={showPicker ? 'expand-less' : 'expand-more'} size={18} color={C.textMuted} />
            </Pressable>
            {showPicker ? (
              <View style={s.picker}>
                <SimpleDatePicker selectedDate={sel || first} onSelectDate={(d) => { const x = startOfDay(d); if (x.getTime() >= first.getTime()) { setPicked(x); Haptics.selectionAsync(); } }} />
              </View>
            ) : null}
          </ScrollView>

          <PrimaryBtn
            label={sel ? `Reschedule for ${WEEKDAYS[sel.getDay()].slice(0, 3)}, ${MON_SHORT[sel.getMonth()]} ${sel.getDate()}` : 'Choose a night'}
            icon={<MaterialIcons name="event" size={18} color={C.ink} />}
            disabled={!sel}
            onPress={() => sel && onConfirm(sel)}
            style={{ marginTop: 16 }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(12,5,28,0.62)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', paddingTop: 12, paddingHorizontal: 18, borderTopLeftRadius: 30, borderTopRightRadius: 30, borderTopWidth: 1, borderColor: 'rgba(239,228,242,0.14)', backgroundColor: '#26134A' },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(239,228,242,0.25)', alignSelf: 'center', marginBottom: 18 },
  eyebrow: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 2.4, color: C.gold, textAlign: 'center' },
  title: { fontFamily: F.display, fontSize: 34, lineHeight: 38, color: C.textStrong, textAlign: 'center', marginTop: 8 },
  sub: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 22, color: C.textSoft, textAlign: 'center', marginTop: 6 },
  week: { flexDirection: 'row', gap: 6, marginTop: 22 },
  day: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(239,228,242,0.12)', backgroundColor: 'rgba(30,15,60,0.35)' },
  dayOn: { borderColor: C.gold, backgroundColor: 'rgba(227,201,138,0.10)', shadowColor: C.gold, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  star: { position: 'absolute', top: -6, right: -4 },
  dow: { fontFamily: F.sans, fontSize: 11.5, color: C.textMuted },
  num: { fontFamily: F.display, fontSize: 23, color: C.text, marginTop: 2 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 16, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.14)', backgroundColor: 'rgba(239,228,242,0.04)' },
  noteText: { flex: 1, fontFamily: F.displayItalic, fontSize: 17, lineHeight: 23, color: C.text },
  other: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 2, marginTop: 6 },
  otherText: { flex: 1, fontFamily: F.sans, fontSize: 15, color: C.textSoft },
  picker: { paddingVertical: 4 },
});
