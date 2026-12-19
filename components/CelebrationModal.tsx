// "It was granted": shown after an ask is sealed. The wax seal stamps down,
// gold dust rises, and the numbers of the ask are read back.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, StyleSheet, Pressable, Animated, Easing } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Path, Rect, Defs, RadialGradient, Stop } from 'react-native-svg';
import { F, C } from './rd';
import { PrimaryBtn } from './rd/kit';
import WaxSeal from './rd/WaxSeal';

interface CelebrationModalProps {
  visible: boolean;
  ritualName: string;
  intention?: string;
  daysActive: number;
  signsLogged: number;
  onClose: () => void;
  onSeeResults?: () => void;
  onUndo?: () => void;
}

const UNDO_SECONDS = 4;
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = (n: number) => NUM[n] || String(n);

const DUST = [
  { x: -130, y: -150, s: 14, gold: true, d: 0 }, { x: 110, y: -180, s: 10, gold: false, d: 300 },
  { x: -150, y: 30, s: 9, gold: false, d: 600 }, { x: 140, y: -20, s: 15, gold: true, d: 150 },
  { x: -70, y: -220, s: 8, gold: true, d: 900 }, { x: 80, y: 90, s: 8, gold: false, d: 1100 },
  { x: 10, y: -250, s: 11, gold: true, d: 450 },
];

function Spark({ size, color }: { size: number; color: string }) {
  return <Svg width={size} height={size} viewBox="-5 -5 10 10"><Path d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill={color} /></Svg>;
}

function Dust({ x, y, s, gold, d, run }: { x: number; y: number; s: number; gold: boolean; d: number; run: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!run) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(d),
      Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [run]);
  return (
    <Animated.View style={{ position: 'absolute', left: x, top: y, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, -6] }) }] }}>
      <Spark size={s} color={gold ? '#E3C98A' : '#F3E6F7'} />
    </Animated.View>
  );
}

export default function CelebrationModal({ visible, ritualName, intention, daysActive, signsLogged, onClose, onSeeResults, onUndo }: CelebrationModalProps) {
  const stamp = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const [left, setLeft] = useState(UNDO_SECONDS);
  const [undone, setUndone] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLeft(UNDO_SECONDS); setUndone(false);
    stamp.setValue(0); rise.setValue(0);
    Animated.sequence([
      Animated.timing(stamp, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
      Animated.timing(rise, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    const t1 = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), 380);
    const timer = setInterval(() => setLeft(n => (n > 0 ? n - 1 : 0)), 1000);
    return () => { clearTimeout(t1); clearInterval(timer); };
  }, [visible]);

  const nights = Math.max(0, daysActive);
  const line = `${intention ? `“${intention}”` : ritualName} came to pass after ${nights === 1 ? 'one night' : `${word(nights)} nights`}${signsLogged > 0 ? ` and ${signsLogged === 1 ? 'one sign' : `${word(signsLogged)} signs`}` : ''}.`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.scrim}>
        <View style={s.glow} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <RadialGradient id="celGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#E3C98A" stopOpacity={0.26} />
                <Stop offset="0.45" stopColor="#C9A0DC" stopOpacity={0.1} />
                <Stop offset="1" stopColor="#C9A0DC" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={100} height={100} fill="url(#celGlow)" />
          </Svg>
        </View>
        <View style={s.center}>
          <View style={s.sealStage}>
            {DUST.map((p, i) => <Dust key={i} {...p} run={visible} />)}
            <Animated.View style={{ opacity: stamp, transform: [{ rotate: '-12deg' }, { scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] }}>
              <WaxSeal size={160} />
            </Animated.View>
          </View>
          <Animated.View style={{ alignItems: 'center', opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
            <Text style={s.cap}>SEALED IN YOUR GRIMOIRE</Text>
            <Text style={s.title}>{undone ? 'Unsealed' : 'It was granted'}</Text>
            <Text style={s.line}>{undone ? 'The ask is open again. Nothing was lost.' : line}</Text>
            {!undone ? (
              <View style={s.stats}>
                <View style={s.stat}><Text style={s.val}>{nights}</Text><Text style={s.lbl}>NIGHT{nights === 1 ? '' : 'S'}</Text></View>
                <View style={s.stat}><Text style={s.val}>{signsLogged}</Text><Text style={s.lbl}>SIGN{signsLogged === 1 ? '' : 'S'}</Text></View>
              </View>
            ) : null}
          </Animated.View>
        </View>
        <View style={s.foot}>
          <PrimaryBtn label={undone ? 'Close' : 'See it in Results'} onPress={undone ? onClose : (onSeeResults || onClose)} />
          {!undone && onUndo && left > 0 ? (
            <Pressable onPress={() => { onUndo(); setUndone(true); }} style={s.undo} hitSlop={8}>
              <Text style={s.undoText}>↶ Undo · {left}s</Text>
            </Pressable>
          ) : (
            <Pressable onPress={onClose} style={s.undo} hitSlop={8}><Text style={s.undoText}>Not now</Text></Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(16,7,36,0.96)' },
  glow: { position: 'absolute', alignSelf: 'center', top: '2%', width: 560, height: 560 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  sealStage: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', marginBottom: 34 },
  cap: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 2.4, color: C.gold },
  title: { fontFamily: F.displayItalic, fontSize: 42, lineHeight: 46, color: '#FBF4FD', marginTop: 10, textAlign: 'center' },
  line: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 23, color: C.textSoft, textAlign: 'center', marginTop: 10 },
  stats: { flexDirection: 'row', gap: 34, marginTop: 22 },
  stat: { alignItems: 'center' },
  val: { fontFamily: F.display, fontSize: 30, color: C.goldPale },
  lbl: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.5, color: C.cap },
  foot: { paddingHorizontal: 20, paddingBottom: 34 },
  undo: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  undoText: { fontFamily: F.sans, fontSize: 13, color: C.textSoft },
});
