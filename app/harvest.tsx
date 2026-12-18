import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { useApp } from '../contexts/AppContext';
import StarField from '../components/StarField';
import { ManifestationRecord } from '../services/mockData';
import { getCyclePosition, getMoonName, moonsBetween } from '../services/lunarCycles';
import { F, Moon, Spark } from '../components/rd';

const MOON_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

function moonsPhrase(n: number): string {
  if (n <= 0) return 'Within a single moon.';
  const word = MOON_WORDS[n] || String(n);
  return `${word.charAt(0).toUpperCase()}${word.slice(1)} moon${n === 1 ? '' : 's'} from ask to arrival.`;
}

type Movement = 'nothing' | 'stirring' | 'cameToPass';

export default function HarvestScreen() {
  const router = useRouter();
  const {
    manifestations, activeEssence, currentCycle, isLoaded,
    markAskStirring, markAskCameToPass, markHarvestDone,
  } = useApp();

  const position = getCyclePosition(new Date());
  const moonName = getMoonName(position.window);

  // Open asks: not yet come to pass, not released. Snapshotted once storage has
  // loaded, so answers don't reorder the deck mid-ceremony.
  const [openAsks, setOpenAsks] = useState<ManifestationRecord[] | null>(null);
  useEffect(() => {
    if (isLoaded && openAsks === null) {
      setOpenAsks(manifestations.filter(m => m.status !== 'spilled' && !m.releasedAt));
    }
  }, [isLoaded, manifestations, openAsks]);

  const [askIndex, setAskIndex] = useState(0);
  const [celebrating, setCelebrating] = useState<ManifestationRecord | null>(null);
  const [answers, setAnswers] = useState<Record<string, Movement>>({});

  const asks = openAsks ?? [];
  const currentAsk: ManifestationRecord | undefined = asks[askIndex];
  const atRecap = openAsks !== null && askIndex >= asks.length && !celebrating;

  // Signs noticed this waxing: cycle-level signs plus sign results filed on asks
  // since the new moon.
  const waxingSigns = useMemo(() => {
    const newMoonAt = currentCycle ? new Date(currentCycle.newMoonAt).getTime() : 0;
    const cycleSigns = (currentCycle?.signs || []).map(s => ({ text: s.text, date: s.noticedAt }));
    const askSigns = manifestations.flatMap(m =>
      m.results
        .filter(r => r.type === 'sign' && new Date(r.date).getTime() >= newMoonAt)
        .map(r => ({ text: r.note, date: r.date }))
    );
    return [...cycleSigns, ...askSigns].sort((a, b) => b.date.localeCompare(a.date));
  }, [currentCycle, manifestations]);

  const answer = (movement: Movement) => {
    if (!currentAsk) return;
    setAnswers(prev => ({ ...prev, [currentAsk.id]: movement }));
    if (movement === 'stirring') {
      Haptics.selectionAsync();
      markAskStirring(currentAsk.id);
      setAskIndex(i => i + 1);
    } else if (movement === 'cameToPass') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      markAskCameToPass(currentAsk.id);
      setCelebrating(currentAsk);
    } else {
      Haptics.selectionAsync();
      setAskIndex(i => i + 1);
    }
  };

  const continueFromCelebration = () => {
    Haptics.selectionAsync();
    setCelebrating(null);
    setAskIndex(i => i + 1);
  };

  const gatherHarvest = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    markHarvestDone();
    if (router.canGoBack()) router.back(); else router.replace('/(tabs)' as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(232,200,138,0.16)', 'rgba(155,109,181,0.12)', 'transparent']}
        locations={[0, 0.45, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', inset: 0 }}
        pointerEvents="none"
      />
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>

        {/* Top bar */}
        <View style={styles.topRow}>
          <Pressable onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)' as any); }} style={styles.backBtn} hitSlop={12}>
            <MaterialIcons name="close" size={20} color={theme.textMuted} />
          </Pressable>
          {asks.length > 0 && !atRecap ? (
            <Text style={styles.progressText}>{Math.min(askIndex + 1, asks.length)} of {asks.length}</Text>
          ) : <View />}
          <View style={{ width: 40 }} />
        </View>

        {/* ─────────── Celebration: it came to pass ─────────── */}
        {celebrating ? (
          <View style={styles.centerWrap}>
            <View style={{ marginTop: 40, marginBottom: 18 }}><Spark size={44} /></View>
            <Text style={styles.celebrateTitle}>It came to pass.</Text>
            <Text style={styles.celebrateAsk}>{celebrating.intention}</Text>
            <Text style={styles.celebrateMoons}>
              {moonsPhrase(moonsBetween(new Date(celebrating.createdAt), new Date()))}
            </Text>
            <Pressable style={styles.btn} onPress={continueFromCelebration}>
              <LinearGradient colors={['#E8C88AEE', '#C9A84CEE']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                <Text style={[styles.btnText, { color: '#2A1F0A' }]}>Continue the harvest</Text>
              </LinearGradient>
            </Pressable>
          </View>
        ) : !atRecap && currentAsk ? (
          /* ─────────── One card per open ask ─────────── */
          <View style={styles.centerWrap}>
            <Moon size={190} hero phaseIndex={4} style={{ marginBottom: 14 }} />
            <Text style={styles.ceremonyLabel}>THE {moonName.toUpperCase()} · HARVEST</Text>
            {askIndex === 0 ? (
              <Text style={styles.openingCopy}>
                The moon is full{activeEssence ? <> over <Text style={styles.essenceInline}>{activeEssence.title}</Text></> : null}. Let's see what moved.
              </Text>
            ) : null}

            <View style={styles.askCard}>
              <Text style={styles.askRitual}>{currentAsk.ritualName}</Text>
              <Text style={styles.askText}>{currentAsk.intention}</Text>
              <Text style={styles.askQuestion}>Any movement?</Text>

              <Pressable style={styles.moveBtn} onPress={() => answer('nothing')}>
                <MaterialIcons name="hourglass-empty" size={18} color={theme.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.moveBtnLabel}>Nothing yet</Text>
                  <Text style={styles.moveBtnSub}>Some things ripen slowly. Keep tending.</Text>
                </View>
              </Pressable>

              <Pressable style={[styles.moveBtn, styles.moveBtnStirring]} onPress={() => answer('stirring')}>
                <MaterialIcons name="waves" size={18} color="#4EA8DE" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.moveBtnLabel, { color: '#4EA8DE' }]}>It's stirring</Text>
                  <Text style={styles.moveBtnSub}>The work is working.</Text>
                </View>
              </Pressable>

              <Pressable style={[styles.moveBtn, styles.moveBtnPassed]} onPress={() => answer('cameToPass')}>
                <MaterialIcons name="auto-awesome" size={18} color="#E8C88A" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.moveBtnLabel, { color: '#E8C88A' }]}>It came to pass</Text>
                  <Text style={styles.moveBtnSub}>The thing arrived.</Text>
                </View>
              </Pressable>
            </View>
          </View>
        ) : (
          /* ─────────── Recap + closing ─────────── */
          <ScrollView contentContainerStyle={styles.recapWrap} showsVerticalScrollIndicator={false}>
            <Moon size={190} hero phaseIndex={4} style={{ marginBottom: 14 }} />
            <Text style={styles.ceremonyLabel}>THE {moonName.toUpperCase()} · HARVEST</Text>

            {asks.length === 0 ? (
              <Text style={styles.openingCopy}>
                The moon is full{activeEssence ? <> over <Text style={styles.essenceInline}>{activeEssence.title}</Text></> : null}. Nothing is being watched yet; the light is still yours.
              </Text>
            ) : (
              <Text style={styles.recapSummary}>
                {Object.values(answers).filter(a => a === 'cameToPass').length > 0
                  ? `${Object.values(answers).filter(a => a === 'cameToPass').length} came to pass this moon.`
                  : 'The watch continues. Nothing is behind.'}
              </Text>
            )}

            <View style={styles.signsCard}>
              <Text style={styles.signsTitle}>
                {waxingSigns.length === 0
                  ? 'No signs noted this waxing'
                  : `${waxingSigns.length} sign${waxingSigns.length === 1 ? '' : 's'} this waxing`}
              </Text>
              {waxingSigns.slice(0, 5).map((s, i) => (
                <View key={i} style={styles.signRow}>
                  <MaterialIcons name="visibility" size={13} color={theme.primary} />
                  <Text style={styles.signText} numberOfLines={2}>{s.text}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.closingCopy}>
              The harvest is gathered. The waning half begins: release what needs releasing.
            </Text>

            <Pressable style={styles.btn} onPress={gatherHarvest}>
              <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                <Text style={styles.btnText}>Gather the harvest</Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        )}

      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  progressText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textMuted },

  centerWrap: { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 16 },
  recapWrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48 },
  moonGlyph: { fontFamily: F.sans, fontSize: 44, marginBottom: 10 },
  ceremonyLabel: {
    fontFamily: F.sansSemi,
    fontSize: 10, color: theme.textMuted,
    letterSpacing: 1.6, marginBottom: 14,
  },
  openingCopy: {
    fontFamily: F.display,
    fontSize: 20, color: theme.textSecondary, textAlign: 'center', lineHeight: 29, marginBottom: 22, paddingHorizontal: 8,
  },
  essenceInline: { fontFamily: F.displayItalic, color: theme.primary },

  askCard: {
    width: '100%', backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.22)',
  },
  askRitual: { fontFamily: F.sansSemi, fontSize: 11, color: theme.textMuted, letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 6 },
  askText: {
    fontFamily: F.displayItalic,
    fontSize: 25, color: '#F7EEF9', lineHeight: 33, marginBottom: 6,
  },
  askQuestion: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, marginBottom: 16 },

  moveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: theme.border, marginBottom: 8,
  },
  moveBtnStirring: { borderColor: 'rgba(78,168,222,0.35)', backgroundColor: 'rgba(78,168,222,0.07)' },
  moveBtnPassed: { borderColor: 'rgba(232,200,138,0.4)', backgroundColor: 'rgba(232,200,138,0.07)' },
  moveBtnLabel: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary },
  moveBtnSub: { fontFamily: F.sans, fontSize: 12, color: theme.textMuted, marginTop: 1 },

  celebrateGlyph: { fontFamily: F.sans, fontSize: 56, marginTop: 40, marginBottom: 18 },
  celebrateTitle: {
    fontSize: 34, color: '#E8C88A',
    fontFamily: F.display, marginBottom: 14,
    textShadowColor: 'rgba(232,200,138,0.4)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 24,
  },
  celebrateAsk: {
    fontFamily: F.displayItalic,
    fontSize: 22, color: '#F7EEF9',
    textAlign: 'center', lineHeight: 30, marginBottom: 10, paddingHorizontal: 12,
  },
  celebrateMoons: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, marginBottom: 32 },

  recapSummary: {
    fontFamily: F.display,
    fontSize: 20, color: theme.textSecondary, textAlign: 'center', lineHeight: 28, marginBottom: 20,
  },
  signsCard: {
    width: '100%', backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14, padding: 16, marginBottom: 24,
    borderWidth: 1, borderColor: theme.border,
  },
  signsTitle: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textSecondary, marginBottom: 10 },
  signRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  signText: { fontFamily: F.sans, flex: 1, fontSize: 13, color: theme.textPrimary, lineHeight: 18 },
  closingCopy: {
    fontFamily: F.displayItalic,
    fontSize: 16, color: theme.textSecondary, textAlign: 'center', lineHeight: 23,
    marginBottom: 24, paddingHorizontal: 8,
  },

  btn: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  btnGrad: { paddingVertical: 16, alignItems: 'center', borderRadius: 14 },
  btnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#1A0D33' },
});
