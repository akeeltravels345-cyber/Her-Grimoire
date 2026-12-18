import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { theme } from '../constants/theme';
import { F } from './rd';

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

export default function InstallPrompt() {
  const [mode, setMode] = useState<Mode>(null);
  const deferredPrompt = useRef<any>(null);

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

  if (mode === null) return null;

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
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.sheet}>
        <View style={styles.headerRow}>
          <Text style={styles.glyph}>{'✦'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Keep your grimoire at hand</Text>
            <Text style={styles.sub}>Add it to your Home Screen and it opens like an app, altar first.</Text>
          </View>
          <Pressable onPress={dismiss} hitSlop={10} style={styles.closeBtn}>
            <Text style={styles.closeText}>{'✕'}</Text>
          </Pressable>
        </View>

        {mode === 'android' ? (
          <Pressable style={styles.installBtn} onPress={installAndroid}>
            <Text style={styles.installBtnText}>Install Grimoire</Text>
          </Pressable>
        ) : (
          <View style={styles.steps}>
            <View style={styles.stepRow}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
              <Text style={styles.stepText}>
                Tap the <Text style={styles.stepStrong}>Share</Text> button {'⬆️'} in Safari's toolbar
              </Text>
            </View>
            <View style={styles.stepRow}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
              <Text style={styles.stepText}>
                Choose <Text style={styles.stepStrong}>Add to Home Screen</Text> {'➕'}
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    padding: 14, paddingBottom: 24, zIndex: 999,
    alignItems: 'center',
  },
  sheet: {
    width: '100%', maxWidth: 440,
    backgroundColor: 'rgba(28,14,58,0.97)',
    borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.35)',
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 8 },
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  glyph: { fontFamily: F.sans, fontSize: 22, color: '#E8C88A', marginTop: 2 },
  title: {
    fontFamily: F.display,
    fontSize: 20, color: '#F5D5E0', marginBottom: 3,
  },
  sub: { fontFamily: F.sans, fontSize: 13, color: '#C4B0D8', lineHeight: 18 },
  closeBtn: {
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  closeText: { fontFamily: F.sans, fontSize: 12, color: '#8878A8' },

  installBtn: {
    marginTop: 14, borderRadius: 12, paddingVertical: 13, alignItems: 'center',
    backgroundColor: '#E8C88A',
  },
  installBtnText: {
    fontFamily: F.display,
    fontSize: 17, color: '#2A1F0A',
  },

  steps: { marginTop: 14, gap: 9 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: {
    width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(232,200,138,0.18)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.4)',
  },
  stepNumText: { fontFamily: F.sansSemi, fontSize: 12, color: '#E8C88A' },
  stepText: { fontFamily: F.sans, flex: 1, fontSize: 14, color: '#DFC4EB', lineHeight: 20 },
  stepStrong: { fontFamily: F.sansSemi, color: '#F5D5E0' },
});
