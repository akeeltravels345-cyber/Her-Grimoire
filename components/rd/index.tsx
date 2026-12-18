// Grimoire redesign — shared building blocks (fonts, palette, moon, ornaments).
import React from 'react';
import { View, Text, Image, StyleSheet, TextStyle, ViewStyle, StyleProp, ImageSourcePropType } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { getCycleWindow } from '../../services/lunarCycles';

// ─── Type ────────────────────────────────────────────────────────────────────
export const F = {
  display: 'CormorantGaramond_500Medium',
  displayItalic: 'CormorantGaramond_500Medium_Italic',
  displaySemi: 'CormorantGaramond_600SemiBold',
  displaySemiItalic: 'CormorantGaramond_600SemiBold_Italic',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemi: 'Inter_600SemiBold',
};

// ─── Palette ─────────────────────────────────────────────────────────────────
export const C = {
  gold: '#E3C98A',
  goldDeep: '#CBB27A',
  goldPale: '#F4E4BE',
  rose: '#E8A0AC',
  lavender: '#D9C2E8',
  ink: '#1A0D33',
  text: '#F3E6F7',
  textStrong: '#F7EEF9',
  textSoft: '#D6CAE3',
  textMuted: '#A898BE',
  cap: '#9F90B8',
  placeholder: '#A193BA',
  hair: 'rgba(239,228,242,0.08)',
  cardBg: 'rgba(239,228,242,0.04)',
  cardBorder: 'rgba(239,228,242,0.10)',
  cardSolid: 'rgba(30,15,60,0.78)',
  done: '#9FDDB9',
};

export const T = StyleSheet.create({
  cap: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: C.cap },
  display: { fontFamily: F.display, color: C.textStrong, fontVariant: ['lining-nums'] },
  italic: { fontFamily: F.displayItalic, color: C.textSoft, fontVariant: ['lining-nums'] },
  body: { fontFamily: F.sans, color: C.text },
});

export const card: ViewStyle = {
  backgroundColor: C.cardBg,
  borderWidth: 1,
  borderColor: C.cardBorder,
  borderRadius: 22,
};

// ─── Four-point spark ────────────────────────────────────────────────────────
export function Spark({ size = 10, color = C.gold }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-5 -5 10 10">
      <Path d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill={color} />
    </Svg>
  );
}

// ─── Section ornament: ✦ LABEL ──────── ───────────────────────────────────────
export function Ornament({ label, style, right }: { label: string; style?: StyleProp<ViewStyle>; right?: React.ReactNode }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>
      <Spark />
      <Text style={[T.cap, { color: C.goldDeep }]}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(227,201,138,0.22)' }} />
      {right}
    </View>
  );
}

export function Cap({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[T.cap, style]}>{children}</Text>;
}

// ─── Luminous moon ───────────────────────────────────────────────────────────
type MoonKey = 'new' | 'waxcres' | 'firstq' | 'waxgib1' | 'waxgib2' | 'waxgib3' | 'full' | 'wangib' | 'lastq' | 'wancres' | 'dark';

const SMALL: Record<MoonKey, ImageSourcePropType> = {
  new: require('../../assets/images/moon/new.png'),
  waxcres: require('../../assets/images/moon/waxcres.png'),
  firstq: require('../../assets/images/moon/firstq.png'),
  waxgib1: require('../../assets/images/moon/waxgib1.png'),
  waxgib2: require('../../assets/images/moon/waxgib2.png'),
  waxgib3: require('../../assets/images/moon/waxgib3.png'),
  full: require('../../assets/images/moon/full.png'),
  wangib: require('../../assets/images/moon/wangib.png'),
  lastq: require('../../assets/images/moon/lastq.png'),
  wancres: require('../../assets/images/moon/wancres.png'),
  dark: require('../../assets/images/moon/dark.png'),
};
const HERO: Record<MoonKey, ImageSourcePropType> = {
  new: require('../../assets/images/moon/hero-new.png'),
  waxcres: require('../../assets/images/moon/hero-waxcres.png'),
  firstq: require('../../assets/images/moon/hero-firstq.png'),
  waxgib1: require('../../assets/images/moon/hero-waxgib1.png'),
  waxgib2: require('../../assets/images/moon/hero-waxgib2.png'),
  waxgib3: require('../../assets/images/moon/hero-waxgib3.png'),
  full: require('../../assets/images/moon/hero-full.png'),
  wangib: require('../../assets/images/moon/hero-wangib.png'),
  lastq: require('../../assets/images/moon/hero-lastq.png'),
  wancres: require('../../assets/images/moon/hero-wancres.png'),
  dark: require('../../assets/images/moon/hero-dark.png'),
};

/** Illuminated fraction (0–1) and waxing flag for any date, from the app's own lunation model. */
export function moonLight(date: Date = new Date()): { frac: number; waxing: boolean } {
  const w = getCycleWindow(date);
  const span = w.nextNewMoonAt.getTime() - w.newMoonAt.getTime();
  const t = Math.min(1, Math.max(0, (date.getTime() - w.newMoonAt.getTime()) / span));
  return { frac: (1 - Math.cos(2 * Math.PI * t)) / 2, waxing: date.getTime() < w.fullMoonAt.getTime() };
}

function keyFor(frac: number, waxing: boolean): MoonKey {
  if (frac <= 0.03) return 'new';
  if (frac >= 0.97) return 'full';
  const near = (opts: [MoonKey, number][]) => opts.reduce((a, b) => (Math.abs(b[1] - frac) < Math.abs(a[1] - frac) ? b : a))[0];
  return waxing
    ? near([['waxcres', 0.25], ['firstq', 0.5], ['waxgib1', 0.65], ['waxgib2', 0.8], ['waxgib3', 0.93]])
    : near([['dark', 0.08], ['wancres', 0.25], ['lastq', 0.5], ['wangib', 0.75]]);
}

/** The app's 8-phase index (0 new … 4 full … 7 waning crescent) → image key. */
export function keyForPhaseIndex(i: number): MoonKey {
  return (['new', 'waxcres', 'firstq', 'waxgib2', 'full', 'wangib', 'lastq', 'wancres'] as MoonKey[])[((i % 8) + 8) % 8];
}

/**
 * The glowing moon. `size` is the moon's disc; the image carries its own halo,
 * so it is drawn 1.25× larger and pulled back by negative margins.
 */
export function Moon({ size, date, phaseIndex, hero, style }: {
  size: number; date?: Date; phaseIndex?: number; hero?: boolean; style?: StyleProp<ViewStyle>;
}) {
  let key: MoonKey;
  if (phaseIndex !== undefined) key = keyForPhaseIndex(phaseIndex);
  else { const m = moonLight(date ?? new Date()); key = keyFor(m.frac, m.waxing); }
  const big = hero ?? size > 48;
  // The disc fills 0.8 of the original art; the canvas was widened 1.5x so the halo can fade out fully.
  const W = size / (0.8 / 1.5);
  return (
    <View style={[{ width: size, height: size }, style]} pointerEvents="none">
      <Image source={big ? HERO[key] : SMALL[key]} style={{ width: W, height: W, margin: -(W - size) / 2 }} resizeMode="contain" />
    </View>
  );
}
