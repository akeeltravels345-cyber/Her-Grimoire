// Loading A — the moon moves through its phases while Grimoire opens.
// Shown before fonts are ready, so its words use the platform serif.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated, Easing, StyleSheet, Platform, AccessibilityInfo } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

const PHASES = [
  require('../../assets/images/moon/hero-new.png'),
  require('../../assets/images/moon/hero-waxcres.png'),
  require('../../assets/images/moon/hero-firstq.png'),
  require('../../assets/images/moon/hero-waxgib2.png'),
  require('../../assets/images/moon/hero-full.png'),
  require('../../assets/images/moon/hero-wangib.png'),
  require('../../assets/images/moon/hero-lastq.png'),
  require('../../assets/images/moon/hero-wancres.png'),
];
const STEP = 500; // ms per phase

const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export default function MoonLoader({ caption = 'Consulting the moon' }: { caption?: string }) {
  const [i, setI] = useState(0);
  const [reduced, setReduced] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const orbit = useRef(new Animated.Value(0)).current;
  const aura = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(v => setReduced(!!v)).catch(() => {});
  }, []);

  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => {
      fade.setValue(0);
      setI(n => (n + 1) % PHASES.length);
      Animated.timing(fade, { toValue: 1, duration: STEP * 0.6, useNativeDriver: true }).start();
    }, STEP);
    const o = Animated.loop(Animated.timing(orbit, { toValue: 1, duration: STEP * 8, easing: Easing.linear, useNativeDriver: true }));
    const a = Animated.loop(Animated.sequence([
      Animated.timing(aura, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(aura, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    o.start(); a.start();
    return () => { clearInterval(t); o.stop(); a.stop(); };
  }, [reduced]);

  const prev = PHASES[(i + PHASES.length - 1) % PHASES.length];
  const rotate = orbit.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const auraScale = aura.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] });
  const auraOpacity = aura.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <LinearGradient
      colors={['#4A2875', '#3A1F65', '#2D1855', '#231245', '#1C0E3A']}
      locations={[0, 0.2, 0.45, 0.7, 1]}
      start={{ x: 0.25, y: 0 }} end={{ x: 0.75, y: 1 }}
      style={s.fill}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading Grimoire"
    >
      <View style={s.stage}>
        <Animated.View style={[s.aura, { opacity: auraOpacity, transform: [{ scale: auraScale }] }]} />
        <Image source={reduced ? PHASES[4] : prev} style={s.moon} />
        {!reduced ? <Animated.Image source={PHASES[i]} style={[s.moon, { opacity: fade }]} /> : null}
        {!reduced ? (
          <Animated.View style={[s.orbit, { transform: [{ rotate }] }]}>
            <View style={s.sparkPos}>
              <Svg width={14} height={14} viewBox="-5 -5 10 10"><Path d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill="#E3C98A" /></Svg>
            </View>
          </Animated.View>
        ) : null}
      </View>
      <Text style={s.title}>Grimoire</Text>
      <Text style={s.caption}>{caption.toUpperCase()}…</Text>
    </LinearGradient>
  );
}

const MOON = 190;
const s = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  stage: { width: MOON, height: MOON, alignItems: 'center', justifyContent: 'center' },
  aura: { position: 'absolute', width: MOON * 1.7, height: MOON * 1.7, borderRadius: MOON, backgroundColor: 'rgba(246,231,192,0.10)', shadowColor: '#F6E7C0', shadowOpacity: 0.6, shadowRadius: 60 },
  moon: { position: 'absolute', width: MOON / 0.8, height: MOON / 0.8 },
  orbit: { position: 'absolute', width: MOON + 44, height: MOON + 44 },
  sparkPos: { position: 'absolute', top: -6, left: (MOON + 44) / 2 - 7 },
  title: { marginTop: 34, fontFamily: serif, fontSize: 40, color: '#F7EEF9', letterSpacing: 0.5 },
  caption: { marginTop: 10, fontSize: 11, letterSpacing: 3, color: '#CBB27A' },
});
