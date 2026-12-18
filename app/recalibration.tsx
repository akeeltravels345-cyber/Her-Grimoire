import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, Pressable, TextInput, StyleSheet, Platform,
  KeyboardAvoidingView, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { useApp } from '../contexts/AppContext';
import StarField from '../components/StarField';
import { ManifestationRecord } from '../services/mockData';
import { getCyclePosition, getMoonName, getSeasonGateInWindow } from '../services/lunarCycles';
import { F, Moon } from '../components/rd';
import PlanetVisual from '../components/PlanetVisual';

type Movement = 'nothing' | 'stirring' | 'cameToPass';
type Phase = 'report' | 'harvestFoldIn' | 'turning' | 'reflection' | 'closed';

const SEASON_LINGER_DAYS = 90;

export default function RecalibrationScreen() {
  const router = useRouter();
  const {
    rituals, manifestations, activeEssence, currentCycle, cycles, isLoaded,
    markAskStirring, markAskCameToPass, releaseAsk, closeCycle,
  } = useApp();

  const position = getCyclePosition(new Date());
  const moonName = getMoonName(position.window);
  const harvestMissed = !!currentCycle && !currentCycle.harvestDoneAt;

  // ── Cycle report numbers ──
  const report = useMemo(() => {
    if (!currentCycle) return { daysTended: 0, ritesCast: 0, signs: 0 };
    const start = new Date(currentCycle.newMoonAt).getTime();
    const tendedDays = new Set<string>();
    let ritesCast = 0;
    rituals.forEach(r => {
      r.journal.forEach(j => {
        const t = new Date(j.date).getTime();
        if (t >= start) {
          ritesCast++;
          tendedDays.add(j.date.slice(0, 10));
        }
      });
    });
    const askSigns = manifestations.reduce((n, m) =>
      n + m.results.filter(x => x.type === 'sign' && new Date(x.date).getTime() >= start).length, 0);
    const signs = (currentCycle.signs?.length || 0) + askSigns;
    return { daysTended: tendedDays.size, ritesCast, signs };
  }, [currentCycle, rituals, manifestations]);

  // ── Season's turning: does a gate fall in this window, and which asks linger? ──
  const seasonGate = useMemo(() => {
    if (!currentCycle) return undefined;
    const sorted = cycles.filter(c => c.id !== currentCycle.id && c.closedAt)
      .sort((a, b) => (b.closedAt || '').localeCompare(a.closedAt || ''));
    const from = sorted[0]?.closedAt ? new Date(sorted[0].closedAt!) : new Date(currentCycle.newMoonAt);
    return getSeasonGateInWindow(from, new Date());
  }, [currentCycle, cycles]);

  // Snapshot decks once storage is loaded so answers don't reshuffle them
  const [foldInAsks, setFoldInAsks] = useState<ManifestationRecord[] | null>(null);
  const [lingeringAsks, setLingeringAsks] = useState<ManifestationRecord[] | null>(null);
  useEffect(() => {
    if (!isLoaded || foldInAsks !== null) return;
    const open = manifestations.filter(m => m.status !== 'spilled' && !m.releasedAt);
    setFoldInAsks(harvestMissed ? open : []);
    if (seasonGate) {
      const cutoff = Date.now() - SEASON_LINGER_DAYS * 24 * 60 * 60 * 1000;
      setLingeringAsks(open.filter(m => new Date(m.createdAt).getTime() < cutoff));
    } else {
      setLingeringAsks([]);
    }
  }, [isLoaded, manifestations, harvestMissed, seasonGate, foldInAsks]);

  const [phase, setPhase] = useState<Phase>('report');
  const [foldInIndex, setFoldInIndex] = useState(0);
  const [turningIndex, setTurningIndex] = useState(0);
  const [cameToPassCount, setCameToPassCount] = useState(0);
  const [releasedCount, setReleasedCount] = useState(0);
  const [reflection, setReflection] = useState('');

  const foldIn = foldInAsks ?? [];
  const lingering = useMemo(() => {
    // Asks resolved during the fold-in shouldn't be asked about again at the turning
    return (lingeringAsks ?? []).filter(m => {
      const live = manifestations.find(x => x.id === m.id);
      return live && live.status !== 'spilled' && !live.releasedAt;
    });
  }, [lingeringAsks, manifestations]);

  const advanceFromReport = () => {
    Haptics.selectionAsync();
    if (foldIn.length > 0) setPhase('harvestFoldIn');
    else if (lingering.length > 0) setPhase('turning');
    else setPhase('reflection');
  };

  const answerFoldIn = (movement: Movement) => {
    const ask = foldIn[foldInIndex];
    if (!ask) return;
    if (movement === 'stirring') markAskStirring(ask.id);
    if (movement === 'cameToPass') { markAskCameToPass(ask.id); setCameToPassCount(n => n + 1); }
    Haptics.selectionAsync();
    const next = foldInIndex + 1;
    if (next < foldIn.length) setFoldInIndex(next);
    else if (lingering.length > 0) setPhase('turning');
    else setPhase('reflection');
  };

  const answerTurning = (decision: 'carry' | 'release' | 'cameToPass') => {
    const ask = lingering[turningIndex];
    if (!ask) return;
    if (decision === 'release') { releaseAsk(ask.id, true); setReleasedCount(n => n + 1); }
    if (decision === 'cameToPass') { markAskCameToPass(ask.id); setCameToPassCount(n => n + 1); }
    Haptics.selectionAsync();
    const next = turningIndex + 1;
    if (next < lingering.length) setTurningIndex(next);
    else setPhase('reflection');
  };

  const sealClose = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    closeCycle(reflection);
    setPhase('closed');
  };

  const plantNext = () => {
    Haptics.selectionAsync();
    router.replace('/planting' as any);
  };

  const currentFoldIn = foldIn[foldInIndex];
  const currentTurning = lingering[turningIndex];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(60,40,100,0.5)', 'rgba(30,20,60,0.3)', 'transparent']}
        locations={[0, 0.5, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', inset: 0 }}
        pointerEvents="none"
      />
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

          {/* Top bar */}
          <View style={styles.topRow}>
            <Pressable onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)' as any); }} style={styles.backBtn} hitSlop={12}>
              <MaterialIcons name="close" size={20} color={theme.textMuted} />
            </Pressable>
            <View style={{ width: 40 }} />
          </View>

          {/* ─────────── The report ─────────── */}
          {phase === 'report' && (
            <ScrollView contentContainerStyle={styles.stepWrap} showsVerticalScrollIndicator={false}>
              <Moon size={110} hero phaseIndex={7} style={{ marginBottom: 14 }} />
              <Text style={styles.ceremonyLabel}>THE {moonName.toUpperCase()} · RECALIBRATION</Text>
              <Text style={styles.openingCopy}>The {moonName} closes.</Text>
              <Text style={styles.openingSub}>Here is how you tended it.</Text>

              <View style={styles.statRow}>
                <View style={styles.statCell}>
                  <Text style={styles.statValue}>{report.daysTended}</Text>
                  <Text style={styles.statLabel}>DAYS TENDED</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={styles.statValue}>{report.ritesCast}</Text>
                  <Text style={styles.statLabel}>RITES CAST</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={styles.statValue}>{report.signs}</Text>
                  <Text style={styles.statLabel}>SIGNS</Text>
                </View>
              </View>

              {activeEssence ? (
                <Text style={styles.essenceLine}>
                  Worked under <Text style={styles.essenceInline}>{activeEssence.title}</Text>
                  {activeEssence.carriedCycles > 0 ? `, ${activeEssence.carriedCycles + 1} moons now.` : '.'}
                </Text>
              ) : null}

              {seasonGate ? (
                <View style={styles.gateNotice}>
                  <Text style={styles.gateNoticeText}>The wheel turns: the {seasonGate.name.toLowerCase()}.</Text>
                </View>
              ) : null}

              <Pressable style={styles.btn} onPress={advanceFromReport}>
                <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                  <Text style={styles.btnText}>
                    {foldIn.length > 0 ? 'Gather what the full moon missed' : 'Continue'}
                  </Text>
                </LinearGradient>
              </Pressable>
            </ScrollView>
          )}

          {/* ─────────── Missed-harvest fold-in (unremarked, no shame) ─────────── */}
          {phase === 'harvestFoldIn' && currentFoldIn && (
            <View style={styles.stepWrap}>
              <Moon size={110} hero phaseIndex={7} style={{ marginBottom: 14 }} />
              <Text style={styles.ceremonyLabel}>THE {moonName.toUpperCase()} · RECALIBRATION</Text>

              <View style={styles.askCard}>
                <Text style={styles.askRitual}>{currentFoldIn.ritualName}</Text>
                <Text style={styles.askText}>{currentFoldIn.intention}</Text>
                <Text style={styles.askQuestion}>Any movement this moon?</Text>

                <Pressable style={styles.moveBtn} onPress={() => answerFoldIn('nothing')}>
                  <MaterialIcons name="hourglass-empty" size={18} color={theme.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.moveBtnLabel}>Nothing yet</Text>
                    <Text style={styles.moveBtnSub}>Some things ripen slowly. Keep tending.</Text>
                  </View>
                </Pressable>
                <Pressable style={[styles.moveBtn, styles.moveBtnStirring]} onPress={() => answerFoldIn('stirring')}>
                  <MaterialIcons name="waves" size={18} color="#4EA8DE" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moveBtnLabel, { color: '#4EA8DE' }]}>It's stirring</Text>
                    <Text style={styles.moveBtnSub}>The work is working.</Text>
                  </View>
                </Pressable>
                <Pressable style={[styles.moveBtn, styles.moveBtnPassed]} onPress={() => answerFoldIn('cameToPass')}>
                  <MaterialIcons name="auto-awesome" size={18} color="#E8C88A" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moveBtnLabel, { color: '#E8C88A' }]}>It came to pass</Text>
                    <Text style={styles.moveBtnSub}>The thing arrived.</Text>
                  </View>
                </Pressable>
              </View>
              <Text style={styles.deckProgress}>{foldInIndex + 1} of {foldIn.length}</Text>
            </View>
          )}

          {/* ─────────── Season's turning ─────────── */}
          {phase === 'turning' && currentTurning && (
            <View style={styles.stepWrap}>
              <View style={{ marginBottom: 14 }}><PlanetVisual planetKey="sun" size={64} /></View>
              <Text style={styles.ceremonyLabel}>{(seasonGate?.name || "SEASON'S TURNING").toUpperCase()}</Text>
              <Text style={styles.openingSub}>
                {lingering.length === 1
                  ? 'One ask has been open longer than a season. What is true for it?'
                  : `${lingering.length} asks have been open longer than a season. What is true for each?`}
              </Text>

              <View style={styles.askCard}>
                <Text style={styles.askRitual}>{currentTurning.ritualName}</Text>
                <Text style={styles.askText}>{currentTurning.intention}</Text>
                <Text style={styles.askQuestion}>Still wanted?</Text>

                <Pressable style={[styles.moveBtn, styles.moveBtnCarry]} onPress={() => answerTurning('carry')}>
                  <MaterialIcons name="all-inclusive" size={18} color="#7ED4A8" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moveBtnLabel, { color: '#7ED4A8' }]}>Carry it on</Text>
                    <Text style={styles.moveBtnSub}>The watch continues.</Text>
                  </View>
                </Pressable>
                <Pressable style={[styles.moveBtn, styles.moveBtnRelease]} onPress={() => answerTurning('release')}>
                  <MaterialIcons name="spa" size={18} color={theme.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moveBtnLabel, { color: theme.primary }]}>Release it</Text>
                    <Text style={styles.moveBtnSub}>Letting go is also an answer.</Text>
                  </View>
                </Pressable>
                <Pressable style={[styles.moveBtn, styles.moveBtnPassed]} onPress={() => answerTurning('cameToPass')}>
                  <MaterialIcons name="auto-awesome" size={18} color="#E8C88A" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moveBtnLabel, { color: '#E8C88A' }]}>It came to pass</Text>
                    <Text style={styles.moveBtnSub}>The thing arrived.</Text>
                  </View>
                </Pressable>
              </View>
              <Text style={styles.deckProgress}>{turningIndex + 1} of {lingering.length}</Text>
            </View>
          )}

          {/* ─────────── Reflection + close ─────────── */}
          {phase === 'reflection' && (
            <ScrollView contentContainerStyle={styles.stepWrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Moon size={110} hero phaseIndex={7} style={{ marginBottom: 14 }} />
              <Text style={styles.ceremonyLabel}>THE {moonName.toUpperCase()} · RECALIBRATION</Text>

              {releasedCount > 0 ? (
                <Text style={styles.releasedLine}>
                  Released with honour. {releasedCount === 1 ? 'One ask' : `${releasedCount} asks`} set down.
                </Text>
              ) : null}
              {cameToPassCount > 0 ? (
                <Text style={styles.passedLine}>
                  {cameToPassCount === 1 ? 'One came to pass' : `${cameToPassCount} came to pass`} this moon. ✨
                </Text>
              ) : null}

              <Text style={styles.reflectionTitle}>One line for the cycle</Text>
              <Text style={styles.openingSub}>What did this moon teach you?</Text>

              <View style={styles.inputBox}>
                <TextInput
                  style={styles.reflectionInput}
                  value={reflection}
                  onChangeText={setReflection}
                  placeholder="It taught me..."
                  placeholderTextColor={theme.textMuted}
                  multiline
                />
              </View>

              <Pressable style={styles.btn} onPress={sealClose}>
                <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                  <Text style={styles.btnText}>Close the cycle</Text>
                </LinearGradient>
              </Pressable>
              <Pressable style={styles.skipLink} onPress={sealClose}>
                <Text style={styles.skipLinkText}>Close without a reflection</Text>
              </Pressable>
            </ScrollView>
          )}

          {/* ─────────── Closed → plant the next ─────────── */}
          {phase === 'closed' && (
            <View style={[styles.stepWrap, { flex: 1, justifyContent: 'center', paddingBottom: 80 }]}>
              <Moon size={150} hero phaseIndex={0} style={{ marginBottom: 14 }} />
              <Text style={styles.closedTitle}>The cycle is closed.</Text>
              <Text style={styles.openingSub}>The new moon waits.</Text>

              <Pressable style={[styles.btn, { marginTop: 24 }]} onPress={plantNext}>
                <LinearGradient colors={['#E8C88AEE', '#C9A84CEE']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                  <Text style={[styles.btnText, { color: '#2A1F0A' }]}>Plant the next</Text>
                </LinearGradient>
              </Pressable>
              <Pressable style={styles.skipLink} onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)' as any); }}>
                <Text style={styles.skipLinkText}>Later</Text>
              </Pressable>
            </View>
          )}

        </KeyboardAvoidingView>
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

  stepWrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 48 },
  moonGlyph: { fontFamily: F.sans, fontSize: 44, marginBottom: 10 },
  ceremonyLabel: {
    fontFamily: F.sansSemi,
    fontSize: 10, color: '#8878A8',
    letterSpacing: 1.6, marginBottom: 14,
  },
  openingCopy: {
    fontFamily: F.display,
    fontSize: 30, color: '#F7EEF9', textAlign: 'center', marginBottom: 6,
  },
  openingSub: {
    fontFamily: F.sans,
    fontSize: 14, color: '#C4B0D8', textAlign: 'center',
    lineHeight: 21, marginBottom: 22, paddingHorizontal: 8,
  },
  essenceInline: { fontFamily: F.displayItalic, color: theme.primary },
  essenceLine: {
    fontFamily: F.display,
    fontSize: 16, color: '#C4B0D8',
    textAlign: 'center', marginBottom: 20,
  },

  statRow: {
    width: '100%', flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 18, marginBottom: 20,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 34, backgroundColor: 'rgba(255,255,255,0.1)' },
  statValue: {
    fontFamily: F.display,
    fontSize: 32, color: '#F7EEF9',
  },
  statLabel: {
    fontFamily: F.sansSemi,
    fontSize: 9, color: '#8878A8', letterSpacing: 1.2, marginTop: 4,
  },

  gateNotice: {
    width: '100%', padding: 14, borderRadius: 12, marginBottom: 20,
    backgroundColor: 'rgba(232,200,138,0.1)',
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.25)',
  },
  gateNoticeText: {
    fontFamily: F.displayItalic,
    fontSize: 16, color: '#E8C88A', textAlign: 'center',
  },

  askCard: {
    width: '100%', backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  askRitual: { fontFamily: F.sansSemi, fontSize: 11, color: '#8878A8', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 6 },
  askText: {
    fontFamily: F.displayItalic,
    fontSize: 25, color: '#F7EEF9', lineHeight: 33, marginBottom: 6,
  },
  askQuestion: { fontFamily: F.sans, fontSize: 14, color: '#C4B0D8', marginBottom: 16 },
  deckProgress: { fontFamily: F.sansSemi, fontSize: 12, color: '#8878A8', marginTop: 14 },

  moveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: theme.border, marginBottom: 8,
  },
  moveBtnStirring: { borderColor: 'rgba(78,168,222,0.35)', backgroundColor: 'rgba(78,168,222,0.07)' },
  moveBtnPassed: { borderColor: 'rgba(232,200,138,0.4)', backgroundColor: 'rgba(232,200,138,0.07)' },
  moveBtnCarry: { borderColor: 'rgba(126,212,168,0.35)', backgroundColor: 'rgba(126,212,168,0.07)' },
  moveBtnRelease: { borderColor: 'rgba(201,160,220,0.35)', backgroundColor: 'rgba(201,160,220,0.07)' },
  moveBtnLabel: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary },
  moveBtnSub: { fontFamily: F.sans, fontSize: 12, color: '#8878A8', marginTop: 1 },

  releasedLine: {
    fontFamily: F.displayItalic,
    fontSize: 16, color: theme.primary, textAlign: 'center', marginBottom: 8,
  },
  passedLine: {
    fontFamily: F.displayItalic,
    fontSize: 16, color: '#E8C88A', textAlign: 'center', marginBottom: 8,
  },
  reflectionTitle: {
    fontFamily: F.display,
    fontSize: 25, color: '#F7EEF9',
    textAlign: 'center', marginTop: 10, marginBottom: 4,
  },
  inputBox: {
    width: '100%', borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)', marginBottom: 20,
  },
  reflectionInput: {
    fontFamily: F.display,
    fontSize: 18, color: '#F7EEF9',
    padding: 16, minHeight: 90, textAlignVertical: 'top',
  },

  closedTitle: {
    fontFamily: F.display,
    fontSize: 32, color: '#F7EEF9', marginBottom: 6,
  },

  btn: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  btnGrad: { paddingVertical: 16, alignItems: 'center', borderRadius: 14 },
  btnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#1A0D33' },
  skipLink: { paddingVertical: 14 },
  skipLinkText: { fontFamily: F.sans, fontSize: 13, color: '#8878A8', textDecorationLine: 'underline' },
});
