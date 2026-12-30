import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import GradientScreen from '../components/GradientScreen';
import { F } from '../components/rd';
import { getTodayPlanet } from '../constants/planetaryData';
import { getCycleWindow, getMoonName } from '../services/lunarCycles';
import { tonightsWhisper } from '../utils/whispers';

/**
 * Director mode — for filming. Stages REAL local notifications (same icon,
 * same copy format as the live reminder system) to fire after a chosen delay,
 * so a recording can catch them arriving on the lock screen. Reached by
 * long-pressing the version number in Profile · About. Nothing here touches
 * practice data.
 */

const DELAYS = [15, 30, 60, 120, 300] as const;

function presets() {
  const planet = getTodayPlanet();
  const w = getCycleWindow(new Date());
  const whisper = tonightsWhisper(new Date());
  return [
    {
      key: 'uncrossing',
      label: 'Uncrossing reminder',
      title: '\u{1F56F} Reminder \u00B7 Uncrossing Rite',
      body: 'Tonight, after dark.',
    },
    {
      key: 'protection',
      label: 'Protection reminder',
      title: '\u{1F56F} Reminder \u00B7 Protection Ward',
      body: 'Tonight, after dark.',
    },
    {
      key: 'fullmoon',
      label: 'Full moon',
      title: '\u{1F315} Full moon tonight',
      body: `The ${getMoonName(w)} rises tonight. Power, clarity, culmination.`,
    },
    {
      key: 'astro',
      label: 'Astrology',
      title: `\u2726 Day of ${planet.name}`,
      body: `${planet.bestWorkings.slice(0, 3).join(', ')}. The sky is with you.`,
    },
    {
      key: 'whisper',
      label: 'Journal prompt',
      title: "\u{1FAB6} Tonight's whisper",
      body: `\u201C${whisper.replace(/^[\u201C"]|[\u201D"]$/g, '')}\u201D`,
    },
  ];
}

interface Staged { id: string; label: string; fireAt: Date }

export default function DirectorScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [delay, setDelay] = useState<number>(30);
  const [customDelay, setCustomDelay] = useState('');
  const [staged, setStaged] = useState<Staged[]>([]);
  const [error, setError] = useState<string | null>(null);

  const effectiveDelay = customDelay.trim() ? Math.max(5, parseInt(customDelay, 10) || 30) : delay;

  const stage = async (p: ReturnType<typeof presets>[number]) => {
    setError(null);
    try {
      if (Platform.OS === 'web') {
        setError('Scheduling works on the phone, not on web.');
        return;
      }
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        if (req.status !== 'granted') { setError('Notifications are not allowed on this device.'); return; }
      }
      const id = await Notifications.scheduleNotificationAsync({
        content: { title: p.title, body: p.body, sound: true },
        trigger: { seconds: effectiveDelay, channelId: undefined } as any,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStaged(prev => [...prev, { id, label: p.label, fireAt: new Date(Date.now() + effectiveDelay * 1000) }]);
    } catch (e: any) {
      setError(e?.message || 'Could not schedule.');
    }
  };

  const cancelAll = async () => {
    for (const s of staged) {
      try { await Notifications.cancelScheduledNotificationAsync(s.id); } catch {}
    }
    setStaged([]);
    Haptics.selectionAsync().catch(() => {});
  };

  const clock = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });

  return (
    <GradientScreen>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <View style={st.header}>
          <Pressable onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/profile' as any); }} style={st.headerBtn} hitSlop={12}>
            <MaterialIcons name="chevron-left" size={22} color={theme.textPrimary} />
          </Pressable>
          <Text style={st.headerTitle}>Director mode</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
          <Text style={st.sub}>
            Stage real notifications for filming. Pick a delay, tap one, lock the phone, roll camera.
          </Text>

          <Text style={st.label}>ARRIVES IN</Text>
          <View style={st.delayRow}>
            {DELAYS.map(d => (
              <Pressable
                key={d}
                style={[st.delayChip, !customDelay && delay === d && st.delayChipOn]}
                onPress={() => { setDelay(d); setCustomDelay(''); Haptics.selectionAsync().catch(() => {}); }}
              >
                <Text style={[st.delayText, !customDelay && delay === d && st.delayTextOn]}>
                  {d < 60 ? `${d}s` : `${d / 60}m`}
                </Text>
              </Pressable>
            ))}
            <TextInput
              style={[st.delayCustom, !!customDelay && st.delayChipOn]}
              value={customDelay}
              onChangeText={setCustomDelay}
              placeholder="custom s"
              placeholderTextColor={theme.textMuted}
              keyboardType="number-pad"
            />
          </View>

          <Text style={st.label}>NOTIFICATIONS</Text>
          {presets().map(p => (
            <Pressable key={p.key} style={st.card} onPress={() => stage(p)}>
              <View style={{ flex: 1 }}>
                <Text style={st.cardLabel}>{p.label}</Text>
                <Text style={st.cardTitle}>{p.title}</Text>
                <Text style={st.cardBody} numberOfLines={2}>{p.body}</Text>
              </View>
              <View style={st.sendBtn}>
                <MaterialIcons name="schedule-send" size={18} color="#1C0E3A" />
              </View>
            </Pressable>
          ))}

          {error ? <Text style={st.error}>{error}</Text> : null}

          {staged.length > 0 ? (
            <>
              <Text style={st.label}>STAGED</Text>
              {staged.map(s => (
                <View key={s.id} style={st.stagedRow}>
                  <MaterialIcons name="hourglass-top" size={14} color="#CBB27A" />
                  <Text style={st.stagedText}>{s.label}{' \u00b7 fires at '}{clock(s.fireAt)}</Text>
                </View>
              ))}
              <Pressable style={st.cancelBtn} onPress={cancelAll}>
                <Text style={st.cancelText}>Cancel all staged</Text>
              </Pressable>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </GradientScreen>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: F.sansMedium, fontSize: 14, color: theme.textSecondary },
  sub: { fontFamily: F.sans, fontSize: 13, color: '#C4B0D8', lineHeight: 19, marginBottom: 18 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#CBB27A', textTransform: 'uppercase' as const, marginTop: 14, marginBottom: 10 },
  delayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  delayChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  delayChipOn: { backgroundColor: 'rgba(203,178,122,0.18)', borderColor: '#CBB27A' },
  delayText: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textSecondary },
  delayTextOn: { color: '#CBB27A' },
  delayCustom: { width: 86, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', fontFamily: F.sansMedium, fontSize: 13, color: theme.textPrimary },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', padding: 14, marginBottom: 10 },
  cardLabel: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1, color: '#8878A8', textTransform: 'uppercase' as const, marginBottom: 4 },
  cardTitle: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textPrimary },
  cardBody: { fontFamily: F.sans, fontSize: 12.5, color: '#C4B0D8', marginTop: 2 },
  sendBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#CBB27A', alignItems: 'center', justifyContent: 'center' },
  error: { fontFamily: F.sans, fontSize: 13, color: theme.error, marginTop: 12 },
  stagedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  stagedText: { fontFamily: F.sans, fontSize: 13, color: theme.textSecondary },
  cancelBtn: { marginTop: 12, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(232,136,152,0.4)' },
  cancelText: { fontFamily: F.sansMedium, fontSize: 13, color: '#E8A0AC' },
});
