import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { C, F } from '../rd';
import { phaseName, nightOf, dayPlanet } from '../rd/kit';

/** Opaque plum used behind every pinned journal header, so scrolling
 *  content never shows through or peeks out under the title. */
export const HEADER_BG = '#34195F';

/** Style for a pinned header block: opaque, with a gold hairline beneath. */
export const pinned: ViewStyle = {
  backgroundColor: HEADER_BG,
  borderBottomWidth: 1,
  borderBottomColor: 'rgba(227,201,138,0.20)',
  zIndex: 5,
};

/** A soft fade hung just under a pinned header: rows dissolve into it
 *  instead of being cut off on a hard edge. Render as the header's sibling,
 *  directly after it, inside a relatively positioned parent. */
export function HeaderFade() {
  return (
    <View pointerEvents="none" style={{ height: 0, zIndex: 4 }}>
      <LinearGradient
        colors={[HEADER_BG, 'rgba(52,25,95,0)']}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 18 }}
      />
    </View>
  );
}

/** Sentence-case a sky segment so every screen reads the same:
 *  "Waxing Gibbous" and "waxing gibbous" both become "Waxing gibbous";
 *  "Day of Venus" and "Jupiter hour" keep their planet capital. */
function tidySegment(seg: string): string {
  const s = seg.trim();
  if (!s) return s;
  if (/^day of /i.test(s)) {
    const p = s.slice(7).trim();
    return `Day of ${p.charAt(0).toUpperCase()}${p.slice(1).toLowerCase()}`;
  }
  const hourOf = s.match(/^hour of (.+)$/i);
  const xHour = s.match(/^(.+?)\s+hour$/i);
  const planet = hourOf ? hourOf[1] : xHour ? xHour[1] : null;
  if (planet) return `${planet.charAt(0).toUpperCase()}${planet.slice(1).toLowerCase()} hour`;
  const m = s.match(/^(.+?)'s day$/i);
  if (m) return `Day of ${m[1].charAt(0).toUpperCase()}${m[1].slice(1).toLowerCase()}`;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** The moon, day and hour segments for an entry, in one consistent form.
 *  Uses the context stored with the entry when there is one, otherwise
 *  derives moon phase and planetary day from the entry's date. */
export function skyParts(date: string | Date, stored?: string | null): string[] {
  if (stored && String(stored).trim()) {
    return String(stored).split('·').map(tidySegment).filter(Boolean);
  }
  const d = new Date(date);
  return [tidySegment(phaseName(nightOf(d))), `Day of ${dayPlanet(d).name}`];
}

/** Round icon button with an accessible name and a hover/focus tooltip,
 *  so unlabeled icons explain themselves. */
export function IconBtn({ icon, label, onPress, active, color }: {
  icon: keyof typeof MaterialIcons.glyphMap; label: string; onPress: () => void; active?: boolean; color?: string;
}) {
  const [tip, setTip] = useState(false);
  return (
    <View style={{ zIndex: tip ? 20 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: !!active }}
        hitSlop={6}
        onPress={onPress}
        onHoverIn={() => setTip(true)} onHoverOut={() => setTip(false)}
        onFocus={() => setTip(true)} onBlur={() => setTip(false)}
        style={[ib.btn, active ? ib.on : null]}
      >
        <MaterialIcons name={icon} size={19} color={color || (active ? C.gold : C.text)} />
      </Pressable>
      {tip ? (
        <View pointerEvents="none" style={ib.tip}><Text style={ib.tipText} numberOfLines={1}>{label}</Text></View>
      ) : null}
    </View>
  );
}

/** One field label style for the whole journal editor. */
export function FieldLabel({ children, note, style }: { children: string; note?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 24, marginBottom: 9 }, style]}>
      <Text style={ib.label}>{children.toUpperCase()}</Text>
      {note ? <Text style={ib.note}>{note}</Text> : null}
    </View>
  );
}

const ib = StyleSheet.create({
  btn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: 'rgba(239,228,242,0.18)', backgroundColor: 'rgba(239,228,242,0.06)', alignItems: 'center', justifyContent: 'center' },
  on: { borderColor: 'rgba(227,201,138,0.6)', backgroundColor: 'rgba(227,201,138,0.14)' },
  tip: { position: 'absolute', top: 44, right: 0, backgroundColor: '#1A0D33', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(227,201,138,0.35)', paddingHorizontal: 9, paddingVertical: 5, minWidth: 96, alignItems: 'center' },
  tipText: { fontFamily: F.sansMedium, fontSize: 11.5, color: C.goldPale },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: C.goldDeep },
  note: { fontFamily: F.sans, fontSize: 11.5, color: C.textMuted },
});
