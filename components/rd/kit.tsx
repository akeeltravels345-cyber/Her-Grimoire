// Grimoire redesign — screen kit: header buttons, buttons, sign glyphs, moon wording.
import React from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { F, C, moonLight } from './index';
import { getMoonIllumination, nextFullMoon } from '../../utils/moonPhase';
import { DAY_RULERS, getPlanetByKey } from '../../constants/planetaryData';

export const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const FULL_MOON_NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Harvest', "Hunter's", 'Beaver', 'Cold'];

export const shortDate = (d: string | Date) => { const x = new Date(d); return `${MON_SHORT[x.getMonth()]} ${x.getDate()}`; };
export const longDate = (d: string | Date) => { const x = new Date(d); return `${WEEKDAYS[x.getDay()]}, ${MONTHS[x.getMonth()]} ${x.getDate()}`; };
/** The evening of a calendar day — what "that night's moon" means. */
export const nightOf = (d: string | Date) => { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate(), 21); };
export const nightsBetween = (a: string | Date, b: string | Date) => Math.max(0, Math.round((nightOf(b).getTime() - nightOf(a).getTime()) / 86400000));

export function phaseName(date: Date): string {
  const { frac, waxing } = moonLight(date);
  if (frac <= 0.03) return 'New moon';
  if (frac >= 0.97) return 'Full moon';
  if (Math.abs(frac - 0.5) < 0.08) return waxing ? 'First quarter' : 'Last quarter';
  return `${waxing ? 'Waxing' : 'Waning'} ${frac < 0.5 ? 'crescent' : 'gibbous'}`;
}
/** "The moon swells toward the Cold Moon" / "The moon wanes toward the dark". */
export function moonDrift(date: Date): string {
  const m = getMoonIllumination(date);
  return m.waxing ? `The moon swells toward the ${FULL_MOON_NAMES[nextFullMoon(date).getMonth()]} Moon` : 'The moon wanes toward the dark';
}
export const dayPlanet = (d: string | Date) => getPlanetByKey(DAY_RULERS[new Date(d).getDay()]);

// ─── Header circle button ────────────────────────────────────────────────────
export function CircleBtn({ icon, onPress, color = C.text, size = 40, active, label }: {
  icon: keyof typeof MaterialIcons.glyphMap; onPress?: () => void; color?: string; size?: number; active?: boolean; label?: string;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={label} style={[k.circle, { width: size, height: size, borderRadius: size / 2 }, active ? k.circleOn : null]}>
      <MaterialIcons name={icon} size={size * 0.5} color={color} />
    </Pressable>
  );
}

/** Top bar: round back/close on the left, an optional caps title, actions on the right. */
export function TopBar({ left, title, right, style }: { left?: React.ReactNode; title?: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[k.top, style]}>
      <View style={k.topSide}>{left}</View>
      {title ? <Text style={k.topTitle} numberOfLines={1}>{title.toUpperCase()}</Text> : <View style={{ flex: 1 }} />}
      <View style={[k.topSide, { justifyContent: 'flex-end' }]}>{right}</View>
    </View>
  );
}

// ─── Buttons ─────────────────────────────────────────────────────────────────
type BtnProps = { label: string; onPress?: () => void; icon?: React.ReactNode; disabled?: boolean; style?: StyleProp<ViewStyle> };
export function PrimaryBtn({ label, onPress, icon, disabled, style }: BtnProps) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[k.btn, k.primary, disabled ? { opacity: 0.45 } : null, style]}>
      {icon}<Text style={[k.btnText, { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}
export function GhostBtn({ label, onPress, icon, disabled, style }: BtnProps) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[k.btn, k.ghost, disabled ? { opacity: 0.45 } : null, style]}>
      {icon}<Text style={[k.btnText, { color: C.text }]}>{label}</Text>
    </Pressable>
  );
}
export function GoldBtn({ label, onPress, icon, disabled, style }: BtnProps) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[k.btn, k.gold, disabled ? { opacity: 0.45 } : null, style]}>
      {icon}<Text style={[k.btnText, { color: C.goldPale }]}>{label}</Text>
    </Pressable>
  );
}
/** Dashed outline button for optional extras ("+ Add a photo"). */
export function DashedBtn({ label, onPress, color = C.textSoft, style }: { label: string; onPress?: () => void; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} style={[k.dashed, style]}>
      <Text style={[k.dashedText, { color }]}>{label}</Text>
    </Pressable>
  );
}

// ─── Selectable chip ─────────────────────────────────────────────────────────
export function Chip({ label, on, onPress, onLongPress, color, icon, dashed }: {
  label: string; on?: boolean; onPress?: () => void; onLongPress?: () => void; color?: string; icon?: React.ReactNode; dashed?: boolean;
}) {
  const tint = color || C.lavender;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={500}
      style={[k.chip, dashed ? k.chipDashed : null, on ? { borderColor: tint, backgroundColor: tint + '22' } : null]}>
      {icon}
      <Text style={[k.chipText, on ? { color: C.textStrong, fontFamily: F.sansMedium } : null, dashed ? { color: C.textMuted } : null]}>{label}</Text>
    </Pressable>
  );
}

// ─── Icons ───────────────────────────────────────────────────────────────────
export function Candle({ size = 14, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <Svg width={size * 0.6} height={size} viewBox="0 0 8 14">
      {lit ? <Path d="M4 0C4.7 1.4 5.6 2.4 5.6 3.6C5.6 4.6 4.9 5.3 4 5.3C3.1 5.3 2.4 4.6 2.4 3.6C2.4 2.6 3.3 1.8 4 0Z" fill={C.gold} /> : null}
      <Path d="M2 6.5h4v7.5H2z" fill={C.goldPale} opacity={0.9} />
    </Svg>
  );
}
export function Quill({ size = 14, color = C.textSoft }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M20 4C12 4 6 9 5 17L3 21M5 17c4 0 9-2 11-7M9 13h5" stroke={color} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export const SIGN_ICON: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  synchronicity: 'all-inclusive', omen: 'visibility', dream: 'bedtime', encounter: 'people-outline', symbol: 'star-outline', number: 'tag',
};
export const SIGN_LABEL: Record<string, string> = {
  synchronicity: 'Synchronicity', omen: 'Omen', dream: 'Dream', encounter: 'Encounter', symbol: 'Symbol', number: 'Repeated Number',
};
export const SIGN_COLOR: Record<string, string> = {
  synchronicity: '#9FDDB9', omen: '#D9C2E8', dream: '#B9C6F2', encounter: '#E8A0AC', symbol: '#E3C98A', number: '#9FDDB9',
};
export function SignGlyph({ type, size = 22 }: { type?: string; size?: number }) {
  const t = type || 'symbol';
  const col = SIGN_COLOR[t] || C.lavender;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: col + '99', backgroundColor: col + '22', alignItems: 'center', justifyContent: 'center' }}>
      <MaterialIcons name={SIGN_ICON[t] || 'auto-awesome'} size={size * 0.56} color={col} />
    </View>
  );
}

/** Small caps eyebrow with a coloured dot: "● MONEY WORK · WEEKLY". */
export function Eyebrow({ text, dot, color = C.cap }: { text: string; dot?: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} /> : null}
      <Text style={{ fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.6, color }}>{text.toUpperCase()}</Text>
    </View>
  );
}

/** Big Cormorant page title with an italic line under it. */
export function PageTitle({ title, sub, style }: { title: string; sub?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 8, marginBottom: 22 }, style]}>
      <Text style={{ fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.textStrong }}>{title}</Text>
      {sub ? <Text style={{ fontFamily: F.displayItalic, fontSize: 17, lineHeight: 23, color: C.textSoft, marginTop: 4 }}>{sub}</Text> : null}
    </View>
  );
}

export const kit = StyleSheet.create({
  card: { backgroundColor: C.cardSolid, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 22, padding: 18 },
  title: { fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.textStrong },
  lede: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 25, color: C.textSoft },
  body: { fontFamily: F.display, fontSize: 18, lineHeight: 26, color: C.text },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.6, color: C.cap },
  input: { fontFamily: F.display, fontSize: 18, lineHeight: 25, color: C.textStrong, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.55)', borderRadius: 18, padding: 16 },
  rule: { height: 1, backgroundColor: C.hair },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 12 },
});

const k = StyleSheet.create({
  circle: { borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.cardBg, alignItems: 'center', justifyContent: 'center' },
  circleOn: { borderColor: 'rgba(227,201,138,0.5)', backgroundColor: 'rgba(227,201,138,0.10)' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, minHeight: 56 },
  topSide: { minWidth: 88, flexDirection: 'row', alignItems: 'center', gap: 8 },
  topTitle: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 12, letterSpacing: 2.2, color: C.textMuted },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 20, minHeight: 52 },
  primary: { backgroundColor: C.lavender },
  ghost: { borderWidth: 1, borderColor: 'rgba(239,228,242,0.22)', backgroundColor: 'rgba(30,15,60,0.55)' },
  gold: { borderWidth: 1, borderColor: 'rgba(227,201,138,0.6)', backgroundColor: 'rgba(227,201,138,0.08)' },
  btnText: { fontFamily: F.sansMedium, fontSize: 15 },
  dashed: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(239,228,242,0.25)' },
  dashedText: { fontFamily: F.sans, fontSize: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239,228,242,0.16)', paddingHorizontal: 14, paddingVertical: 9 },
  chipDashed: { borderStyle: 'dashed' },
  chipText: { fontFamily: F.sans, fontSize: 14, color: C.textSoft },
});
