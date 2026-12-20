import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Linking } from 'react-native';
import { F } from './rd';
import { DEMO_SEED_ENABLED, REAL_APP_URL } from '../constants/featureFlags';

/**
 * Persistent "this is a demo" strip, demo builds only. Everything below it is
 * sample data, so the visitor must never mistake it for their own practice;
 * the one action we want from them is starting a real account.
 */
export default function DemoBanner() {
  if (!DEMO_SEED_ENABLED) return null;

  const goCreate = () => {
    const url = `${REAL_APP_URL}/onboarding`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.href = url;
    else Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.bar}>
      <View style={styles.dot} />
      <Text style={styles.text} numberOfLines={1}>Demo · sample data, not your practice</Text>
      <Pressable onPress={goCreate} style={styles.cta} accessibilityRole="button">
        <Text style={styles.ctaText}>Create your account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: '#2E1657',
    borderBottomWidth: 1, borderBottomColor: 'rgba(227,201,138,0.35)',
    zIndex: 1000,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#E3C98A' },
  text: { flex: 1, fontFamily: F.sansMedium, fontSize: 12, color: '#F0E4C8', letterSpacing: 0.3 },
  cta: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14,
    backgroundColor: '#E3C98A',
  },
  ctaText: { fontFamily: F.sansSemi, fontSize: 12, color: '#2A1540' },
});
