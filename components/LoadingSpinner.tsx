// Loading A in miniature: the moon turning through its phases.
// Keeps the old props so every "saving…" state picks it up.
import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Animated, StyleSheet } from 'react-native';

const PHASES = [
  require('../assets/images/moon/hero-new.png'),
  require('../assets/images/moon/hero-waxcres.png'),
  require('../assets/images/moon/hero-firstq.png'),
  require('../assets/images/moon/hero-waxgib2.png'),
  require('../assets/images/moon/hero-full.png'),
  require('../assets/images/moon/hero-wangib.png'),
  require('../assets/images/moon/hero-lastq.png'),
  require('../assets/images/moon/hero-wancres.png'),
];
const STEP = 380;

interface LoadingSpinnerProps {
  size?: number;
  /** kept for compatibility; the moon has its own light */
  color?: string;
  strokeWidth?: number;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ size = 48 }) => {
  const [i, setI] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const t = setInterval(() => {
      fade.setValue(0);
      setI(n => (n + 1) % PHASES.length);
      Animated.timing(fade, { toValue: 1, duration: STEP * 0.6, useNativeDriver: true }).start();
    }, STEP);
    return () => clearInterval(t);
  }, []);
  // The moon art is drawn at 0.8/1.5 of its image, leaving room for its glow.
  const img = size / (0.8 / 1.5);
  const prev = PHASES[(i + PHASES.length - 1) % PHASES.length];
  return (
    <View style={[styles.container, { width: size, height: size }]} accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Image source={prev} style={{ position: 'absolute', width: img, height: img }} />
      <Animated.Image source={PHASES[i]} style={{ position: 'absolute', width: img, height: img, opacity: fade }} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
});

export default LoadingSpinner;
