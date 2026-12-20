import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Image } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { usePathname } from 'expo-router';
import { theme } from '../constants/theme';
import { F } from './rd';
import { useApp } from '../contexts/AppContext';

/**
 * "Add Grimoire to your Home Screen" nudge (web only).
 *
 * Android/Chrome: catches beforeinstallprompt and offers the real native
 * install dialog behind one gold button.
 * iOS Safari: no programmatic install exists, so it shows the two
 * illustrated steps (Share, then Add to Home Screen).
 * Never shows when already installed (standalone display mode), waits a
 * few seconds before appearing, and a dismissal snoozes it for a week.
 * Append ?install-preview=1 to force it (for demos and testing).
 */

const SNOOZE_KEY = 'grimoire_install_prompt_snooze';
const SNOOZE_DAYS = 7;
const SHOW_DELAY_MS = 6000;

type Mode = 'android' | 'ios' | null;

// The prompt must never cover onboarding or the auth screens: it waits until
// the user is onboarded and inside the signed-in app.
const QUIET_ROUTES = ['/onboarding', '/sign-in', '/forgot-password', '/reset-password', '/privacy-policy', '/terms-of-service'];

export default function InstallPrompt() {
  const [mode, setMode] = useState<Mode>(null);
  const deferredPrompt = useRef<any>(null);
  const pathname = usePathname();
  const { isOnboarded, isLoaded } = useApp();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const forced = window.location.search.includes('install-preview=1');

    // Already installed to a home screen: never ask again.
    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any).standalone === true;
    if (standalone && !forced) return;

    // Snoozed recently.
    if (!forced) {
      try {
        const until = Number(window.localStorage.getItem(SNOOZE_KEY) || 0);
        if (until > Date.now()) return;
      } catch {}
    }

    const ua = window.navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const showLater = (m: Mode) => {
      timer = setTimeout(() => setMode(m), forced ? 400 : SHOW_DELAY_MS);
    };

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPrompt.current = e;
      showLater('android');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    if (isIOS) showLater('ios');
    else if (forced) showLater('ios'); // preview on desktop shows the iOS sheet

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Hold the sheet (without losing the captured install event) until the
  // user has finished onboarding and left the auth screens.
  const quiet = !isLoaded || !isOnboarded || QUIET_ROUTES.some(r => pathname?.startsWith(r));
  if (mode === null || quiet) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000));
    } catch {}
    setMode(null);
  };

  const installAndroid = async () => {
    const ev = deferredPrompt.current;
    if (!ev) { dismiss(); return; }
    try {
      ev.prompt();
      const choice = await ev.userChoice;
      if (choice?.outcome === 'accepted') setMode(null);
      else dismiss();
    } catch { dismiss(); }
  };

  return (
    <View style={styles.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.iconWrap}><Image source={ICON} style={styles.icon} /></View>
        <Text style={styles.title}>Keep your grimoire at hand</Text>
        <Text style={styles.sub}>Add it to your Home Screen and it opens like an app, altar first.</Text>
        {mode === 'android' ? (
          <Pressable style={styles.primary} onPress={installAndroid}>
            <Text style={styles.primaryText}>Add to Home Screen</Text>
          </Pressable>
        ) : (
          <View style={styles.steps}>
            <View style={styles.step}>
              <Text style={styles.num}>1</Text>
              <Text style={styles.stepText}>Tap <Text style={styles.strong}>Share</Text> in Safari's toolbar</Text>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#D9C2E8" strokeWidth={1.6}><Path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8" /></Svg>
            </View>
            <View style={[styles.step, styles.stepLine]}>
              <Text style={styles.num}>2</Text>
              <Text style={styles.stepText}>Choose <Text style={styles.strong}>Add to Home Screen</Text></Text>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#D9C2E8" strokeWidth={1.6}><Rect x={4} y={4} width={16} height={16} rx={3} /><Path d="M12 8v8M8 12h8" /></Svg>
            </View>
          </View>
        )}
        <Pressable style={styles.later} onPress={dismiss}><Text style={styles.laterText}>Maybe later</Text></Pressable>
      </View>
    </View>
  );
}

const ICON = require('../assets/images/moon-witch-icon.png');

const styles = StyleSheet.create({
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 999, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(12,5,28,0.62)' },
  sheet: { width: '100%', maxWidth: 480, paddingTop: 14, paddingHorizontal: 22, paddingBottom: 30, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: 'rgba(239,228,242,0.14)', backgroundColor: '#27144C' },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(239,228,242,0.25)', alignSelf: 'center', marginBottom: 18 },
  iconWrap: { alignSelf: 'center', borderRadius: 18, shadowColor: '#0A0419', shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
  icon: { width: 76, height: 76, borderRadius: 18 },
  title: { fontFamily: F.display, fontSize: 30, lineHeight: 34, color: '#F7EEF9', textAlign: 'center', marginTop: 14 },
  sub: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 22, color: '#D6CAE3', textAlign: 'center', marginTop: 6, paddingHorizontal: 10 },
  primary: { height: 52, borderRadius: 26, marginTop: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D9C2E8' },
  primaryText: { fontFamily: F.sansMedium, fontSize: 14, color: '#1A0D33' },
  steps: { marginTop: 18, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(239,228,242,0.12)', backgroundColor: 'rgba(30,15,60,0.55)' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  stepLine: { borderTopWidth: 1, borderTopColor: 'rgba(239,228,242,0.08)' },
  num: { width: 14, fontFamily: F.displaySemi, fontSize: 18, color: '#E3C98A' },
  stepText: { flex: 1, fontFamily: F.sans, fontSize: 14, color: '#F3E6F7' },
  strong: { fontFamily: F.sansSemi, color: '#F7EEF9' },
  later: { height: 46, marginTop: 14, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(239,228,242,0.16)' },
  laterText: { fontFamily: F.sans, fontSize: 14, color: '#D6CAE3' },
});
