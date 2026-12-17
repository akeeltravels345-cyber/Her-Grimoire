// December's Practice — option A, the moon dial.
// Each day of the month sits on a ring (day 1 at the top, clockwise). Ritual
// days are marked done (gold), missed (rose ring) or ahead (lavender ring); a
// gold arc runs from the 1st to today, where the real moon of tonight sits.
import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, Path, Text as SvgText, Defs, LinearGradient, Stop } from 'react-native-svg';
import { C, F, T, Moon } from './index';

export type DayMark = 'done' | 'missed' | 'ahead';

export default function PracticeDial({ year, month, today, marks, done, total, missed }: {
  year: number; month: number; today: number;
  marks: Record<number, DayMark>;
  done: number; total: number; missed: number;
}) {
  const S = 260, cx = 130, cy = 130, R = 104;
  const n = new Date(year, month + 1, 0).getDate();
  const at = (d: number, r = R) => {
    const a = ((d - 1) / n) * Math.PI * 2;
    return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
  };
  const end = at(today);
  const large = (today - 1) / n > 0.5 ? 1 : 0;
  const arc = today > 1 ? `M${cx} ${cy - R} A${R} ${R} 0 ${large} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}` : '';
  const labels = [1, 8, 15, 22, 29].filter(d => d <= n);

  const ord = today % 10 === 1 && today !== 11 ? 'st' : today % 10 === 2 && today !== 12 ? 'nd' : today % 10 === 3 && today !== 13 ? 'rd' : 'th';
  const label = `${done} of ${total} rituals done this month, ${missed} missed, today the ${today}${ord}`;

  return (
    <View accessible accessibilityLabel={label} style={{ alignItems: 'center' }}>
      <View style={{ width: S, height: S }}>
        <Svg width={S} height={S} viewBox={`0 0 ${S} ${S}`}>
          <Defs>
            <LinearGradient id="pdArc" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={C.gold} stopOpacity={0.2} />
              <Stop offset="1" stopColor={C.gold} />
            </LinearGradient>
          </Defs>
          <Circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(239,228,242,0.10)" strokeWidth={1} />
          {arc ? <Path d={arc} fill="none" stroke="url(#pdArc)" strokeWidth={2} strokeLinecap="round" /> : null}
          {labels.map(d => {
            const p = at(d + 0.45, R + 15);
            return <SvgText key={d} x={p.x} y={p.y + 3} textAnchor="middle" fontSize={8.5} fill="#8E80A8" fontFamily={F.sans}>{String(d)}</SvgText>;
          })}
          {Object.entries(marks).map(([k, m]) => {
            const d = Number(k);
            if (d === today) return null;
            const p = at(d);
            if (m === 'done') return (
              <React.Fragment key={k}>
                <Circle cx={p.x} cy={p.y} r={8} fill={C.gold} opacity={0.18} />
                <Circle cx={p.x} cy={p.y} r={5} fill={C.gold} />
              </React.Fragment>
            );
            if (m === 'missed') return <Circle key={k} cx={p.x} cy={p.y} r={4.5} fill="#1C0E3A" stroke={C.rose} strokeWidth={1.3} />;
            return <Circle key={k} cx={p.x} cy={p.y} r={4} fill="#1C0E3A" stroke="rgba(217,194,232,0.6)" strokeWidth={1} />;
          })}
        </Svg>
        {/* tonight's moon on today's place in the ring */}
        <View style={{ position: 'absolute', left: end.x - 16, top: end.y - 16 }} pointerEvents="none">
          <Moon size={32} />
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
          <Text style={[T.display, { fontSize: 60, lineHeight: 62 }]}>
            {done}<Text style={{ fontSize: 28, color: C.cap }}>/{total}</Text>
          </Text>
          <Text style={[T.cap, { fontSize: 9, marginTop: 4 }]}>Rituals woven</Text>
          {missed > 0 ? (
            <Text style={[T.italic, { fontSize: 14, marginTop: 6, color: C.rose }]}>{missed} slipped by</Text>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 6 }}>
        {[['Done', C.gold, true], ['Missed', C.rose, false], ['Ahead', C.lavender, false]].map(([l, c, fill]) => (
          <View key={l as string} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: fill ? (c as string) : 'transparent', borderWidth: fill ? 0 : 1, borderColor: c as string }} />
            <Text style={{ fontFamily: F.sans, fontSize: 11, color: C.textMuted }}>{l as string}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
