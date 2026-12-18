import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import PlanetVisual from '../components/PlanetVisual';
import { F, C, T, card, Ornament, Moon, Spark } from '../components/rd';
import { TopBar, CircleBtn, PrimaryBtn, GhostBtn, Chip, Eyebrow, longDate, nightsBetween } from '../components/rd/kit';

// One upcoming alignment (full moon, new moon, solstice or equinox), opened
// from "Upcoming Alignments" on Home: what it is, what it's for, how to meet it.

type Kind = 'full' | 'new' | 'season';

const MOON_LORE: Record<string, string> = {
  'Wolf Moon': 'Named for the hungry howls of deep winter. A moon for protection, loyalty and the strength of your own pack.',
  'Snow Moon': 'The month of heaviest snow. A quiet, inward moon for purification and tending what sleeps beneath the surface.',
  'Worm Moon': 'The ground softens and the earth stirs. A moon of awakening, for clearing space and preparing new soil.',
  'Pink Moon': 'Named for the first wild phlox of spring. A moon of growth, tenderness and opening the heart.',
  'Flower Moon': 'Everything blooms at once. A moon of abundance, beauty, fertility and love magic.',
  'Strawberry Moon': 'The sweet fruit of early summer. A moon for gratitude, romance and enjoying what has ripened.',
  'Thunder Moon': 'Summer storms gather. A moon of power and breakthrough, for charging intentions with force.',
  'Sturgeon Moon': 'When the great fish were easiest to catch. A moon of plenty, for prosperity and receiving.',
  'Harvest Moon': 'Light enough to gather crops by night. A moon for reaping, thanks, and taking stock of the year.',
  "Hunter's Moon": 'The time to prepare for the dark half of the year. A moon for focus, aim and protection.',
  'Beaver Moon': 'Lodges are built before the freeze. A moon for securing home, money and the people you love.',
  'Cold Moon': 'The longest nights of the year. A moon for rest, reflection and keeping your inner flame alight.',
};

const SEASON: Record<string, { festival: string; lore: string; workings: string[]; prepare: string[] }> = {
  'Winter solstice': {
    festival: 'Yule',
    lore: 'The longest night of the year, and the turning point where the light begins to return. An ancient night of endings and rebirth: let the old year go and welcome the sun back.',
    workings: ['Release', 'Renewal', 'Candle magic', 'Protection', 'Abundance', 'Hope'],
    prepare: ['Gather evergreens, pine or holly for the altar', 'Write down what you want to leave in the dark', 'Light a candle at sunset and keep it burning as the night turns', 'Greet the sunrise the next morning, even briefly'],
  },
  'Spring equinox': {
    festival: 'Ostara',
    lore: 'Day and night stand equal, and the light begins to win. A threshold of balance and fresh growth, the natural time to plant what you want to see bloom.',
    workings: ['New beginnings', 'Fertility', 'Balance', 'Growth', 'Seed spells'],
    prepare: ['Spring-clean your altar or space', 'Choose seeds to plant with an intention', 'Decorate an egg as a vessel for a wish', 'Sit with what needs balancing in your life'],
  },
  'Summer solstice': {
    festival: 'Litha',
    lore: 'The longest day and the sun at its height. A peak of power, vitality and joy, best for bold magic and celebrating how far you have come.',
    workings: ['Success', 'Vitality', 'Courage', 'Love', 'Charging tools'],
    prepare: ['Collect sun-loving herbs like St John\'s wort or lavender', 'Set water or crystals out to charge in daylight', 'Name what is already flourishing', 'Plan something joyful for the evening'],
  },
  'Autumn equinox': {
    festival: 'Mabon',
    lore: 'Balance returns as the dark begins to grow. The second harvest: a time of gratitude, sharing and gently letting go of what is finished.',
    workings: ['Gratitude', 'Harvest', 'Balance', 'Release', 'Home & hearth'],
    prepare: ['Make a list of what this year has given you', 'Gather apples, grains or fallen leaves for the altar', 'Share a meal or give something away', 'Choose one thing to release before winter'],
  },
};

const FULL = {
  meaning: 'The moon at her brightest. Energy peaks, hidden things come to light, and intentions set at the new moon reach their fullness.',
  workings: ['Manifestation', 'Charging tools', 'Divination', 'Gratitude', 'Release', 'Love'],
  prepare: ['Cleanse your space the day before', 'Set out water, crystals or tools to charge in the moonlight', 'Write down what has come to fruition since the new moon', 'Name one thing to release as the moon begins to wane'],
};
const NEW = {
  meaning: 'The dark moon, the start of a new cycle. Quiet, fertile ground for planting intentions and beginning again.',
  workings: ['Intention setting', 'New beginnings', 'Seed spells', 'Shadow work', 'Rest'],
  prepare: ['Rest and turn inward in the days before', 'Decide on one clear intention for this cycle', 'Write it down and keep it somewhere you will see it', 'Choose a small first step to take as the moon grows'],
};

function whenText(date: Date): string {
  const n = nightsBetween(new Date(), date);
  if (n <= 0) return 'Tonight';
  if (n === 1) return 'Tomorrow';
  return `In ${n} days`;
}

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function AlignmentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string; date?: string; name?: string }>();
  const kind: Kind = params.kind === 'new' ? 'new' : params.kind === 'season' ? 'season' : 'full';
  const date = useMemo(() => {
    const d = params.date ? new Date(params.date) : new Date();
    return isNaN(d.getTime()) ? new Date() : d;
  }, [params.date]);
  const name = params.name || (kind === 'new' ? 'New Moon' : kind === 'season' ? 'Winter solstice' : 'Full Moon');

  const season = kind === 'season' ? (SEASON[name] || SEASON['Winter solstice']) : null;
  const base = kind === 'full' ? FULL : kind === 'new' ? NEW : null;
  const title = kind === 'full' ? `Full ${name.replace(/ Moon$/, '')} Moon` : name;
  const eyebrow = kind === 'season' ? `${season!.festival} · Wheel of the Year` : kind === 'full' ? 'Full moon' : 'New moon';
  const lore = kind === 'full' ? MOON_LORE[name] : null;
  const meaning = season ? season.lore : base!.meaning;
  const workings = season ? season.workings : base!.workings;
  const prepare = season ? season.prepare : base!.prepare;
  const timeText = kind === 'season' ? '' : ` · ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  const accent = kind === 'season' ? C.gold : C.lavender;

  const planRitual = () => router.push({ pathname: '/add-ritual', params: { date: isoDay(date) } });

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={[theme.primary + '28', theme.primary + '10', 'transparent']}
        locations={[0, 0.4, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320 }}
        pointerEvents="none"
      />
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <StarField starCount={40} showShootingStar={false} />
        <TopBar left={<CircleBtn icon="arrow-back" label="Back" onPress={() => router.back()} />} title="Upcoming alignment" />
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <View style={s.hero}>
            {kind === 'season'
              ? <PlanetVisual planetKey="sun" size={120} showGlow />
              : <Moon size={150} hero phaseIndex={kind === 'full' ? 4 : 0} />}
            <View style={[s.spark, { top: 18, right: 70 }]}><Spark size={10} /></View>
            <View style={[s.spark, { bottom: 26, left: 76 }]}><Spark size={7} color={C.lavender} /></View>
          </View>

          <View style={{ alignItems: 'center' }}>
            <Eyebrow text={eyebrow} color={accent} />
            <Text style={s.title}>{title}</Text>
            <Text style={s.when}>{whenText(date)} · {longDate(date)}{timeText}</Text>
          </View>

          <View style={[card, s.block]}>
            <Text style={s.meaning}>{meaning}</Text>
            {lore ? <Text style={s.lore}>{lore}</Text> : null}
          </View>

          <Ornament label="Best workings" style={{ marginTop: 26 }} />
          <View style={s.chips}>
            {workings.map(w => <Chip key={w} label={w} />)}
          </View>

          <Ornament label="How to prepare" style={{ marginTop: 26 }} />
          <View style={[card, s.block, { paddingVertical: 6 }]}>
            {prepare.map((p, i) => (
              <View key={p} style={[s.step, i > 0 ? s.stepLine : null]}>
                <Text style={s.stepNum}>{i + 1}</Text>
                <Text style={s.stepText}>{p}</Text>
              </View>
            ))}
          </View>

          <View style={{ marginTop: 28, gap: 12 }}>
            <PrimaryBtn label="Plan a ritual for this night" onPress={planRitual} />
            {kind !== 'season'
              ? <GhostBtn label="Open the moon calendar" onPress={() => router.push({ pathname: '/(tabs)/planetary', params: { tab: 'moon' } })} />
              : <GhostBtn label="Write about the turning" onPress={() => router.push({ pathname: '/write-journal', params: { type: 'reflection' } })} />}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: 48 },
  hero: { height: 230, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
  title: { fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.textStrong, textAlign: 'center', marginTop: 8 },
  when: { fontFamily: F.sansMedium, fontSize: 13, color: C.gold, marginTop: 8, textAlign: 'center' },
  block: { marginTop: 22, padding: 18 },
  meaning: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 27, color: C.text },
  lore: { fontFamily: F.sans, fontSize: 14, lineHeight: 21, color: C.textSoft, marginTop: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  step: { flexDirection: 'row', gap: 14, paddingVertical: 12, alignItems: 'flex-start' },
  stepLine: { borderTopWidth: 1, borderTopColor: 'rgba(239,228,242,0.08)' },
  stepNum: { fontFamily: F.displaySemi, fontSize: 18, color: C.gold, width: 16, lineHeight: 22 },
  stepText: { flex: 1, fontFamily: F.display, fontSize: 17, lineHeight: 22, color: C.text },
});
