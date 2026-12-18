import React, { useMemo, useState } from 'react';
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
import { EssencePolarity, Ritual } from '../services/mockData';
import { getCyclePosition, getMoonName } from '../services/lunarCycles';
import { resolveCategoryColor } from '../utils/categoryHelpers';
import { F, Moon, Spark } from '../components/rd';

const POLARITIES: { id: EssencePolarity; label: string; sub: string; icon: string; color: string }[] = [
  { id: 'invite',  label: 'Invite',  sub: 'Something new in',          icon: 'auto-awesome', color: '#5EBD8A' },
  { id: 'change',  label: 'Change',  sub: 'What is',                   icon: 'sync',         color: '#4EA8DE' },
  { id: 'release', label: 'Release', sub: 'What no longer serves',     icon: 'spa',          color: '#A78BFA' },
];

type Step = 0 | 1 | 2;

/** Strip the " — Day N of M" suffix from consecutive-day group entries. */
function cleanName(name: string): string {
  return name.replace(/\s+— Day \d+ of \d+$/, '');
}

export default function PlantingScreen() {
  const router = useRouter();
  const {
    rituals, categories, categoryColors,
    activeEssence, currentCycle,
    setEssence, carryEssence, planCycleRituals, updateRitual,
  } = useApp();

  const position = getCyclePosition(new Date());
  const moonName = getMoonName(position.window);

  const [step, setStep] = useState<Step>(0);
  // Essence step
  const [choosingNew, setChoosingNew] = useState(!activeEssence);
  const [carrying, setCarrying] = useState(false);
  const [polarity, setPolarity] = useState<EssencePolarity | null>(null);
  const [essenceTitle, setEssenceTitle] = useState('');
  // Workings step
  const [selectedIds, setSelectedIds] = useState<string[]>(currentCycle?.plannedRitualIds || []);
  const [askDrafts, setAskDrafts] = useState<Record<string, string>>({});

  // One representative per logical ritual (series/group collapse), working only
  const workingRituals = useMemo(() => {
    const groups = new Map<string, Ritual>();
    rituals.forEach(r => {
      if (r.type === 'standing') return;
      if (r.status === 'dismissed') return;
      const key = r.seriesId || r.groupId || r.id;
      const existing = groups.get(key);
      // Keep the earliest instance as the representative
      if (!existing || (r.scheduledDate || '') < (existing.scheduledDate || '')) {
        groups.set(key, r);
      }
    });
    return Array.from(groups.values());
  }, [rituals]);

  const standingRituals = useMemo(() => {
    const seen = new Set<string>();
    return rituals.filter(r => {
      if (r.type !== 'standing' || r.status === 'dismissed') return false;
      const key = r.seriesId || r.groupId || r.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [rituals]);

  const essenceReady = carrying || (choosingNew && polarity !== null && essenceTitle.trim().length > 0);
  const displayEssence = carrying && activeEssence ? activeEssence.title : essenceTitle.trim();
  const displayPolarity = carrying && activeEssence ? activeEssence.polarity : polarity;

  const toggleRitual = (id: string) => {
    Haptics.selectionAsync();
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const exitScreen = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)' as any);
  };
  const goNext = () => { Haptics.selectionAsync(); setStep(s => Math.min(2, s + 1) as Step); };
  const goBack = () => {
    if (step === 0) { exitScreen(); return; }
    Haptics.selectionAsync();
    setStep(s => Math.max(0, s - 1) as Step);
  };

  const sealCycle = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (carrying) {
      carryEssence();
    } else if (polarity && essenceTitle.trim()) {
      setEssence(essenceTitle, polarity);
    }
    // Write any asks captured inline for rituals that lacked one
    Object.entries(askDrafts).forEach(([ritualId, ask]) => {
      if (ask.trim()) updateRitual(ritualId, { tangibleOutcome: ask.trim() });
    });
    planCycleRituals(selectedIds);
    exitScreen();
  };

  const selectedRituals = workingRituals.filter(r => selectedIds.includes(r.id));

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(155,109,181,0.22)', 'rgba(100,60,160,0.1)', 'transparent']}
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
            <Pressable onPress={goBack} style={styles.backBtn} hitSlop={12}>
              <MaterialIcons name={step === 0 ? 'close' : 'arrow-back'} size={20} color={theme.textMuted} />
            </Pressable>
            <View style={styles.dots}>
              {[0, 1, 2].map(i => (
                <View key={i} style={[styles.dot, i === step ? styles.dotActive : i < step ? styles.dotDone : styles.dotInactive]} />
              ))}
            </View>
            <View style={{ width: 40 }} />
          </View>

          {/* ─────────── Step 0: the essence ─────────── */}
          {step === 0 && (
            <ScrollView contentContainerStyle={styles.stepWrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Moon size={140} hero phaseIndex={0} style={{ marginBottom: 14 }} />
              <Text style={styles.ceremonyLabel}>THE {moonName.toUpperCase()} · PLANTING</Text>

              {activeEssence && !choosingNew ? (
                <>
                  <Text style={styles.stepTitle}>Last moon you worked under</Text>
                  <Text style={styles.essenceEcho}>{activeEssence.title}</Text>
                  <Text style={styles.stepSub}>Carry it into this cycle, or set a new essence?</Text>

                  <Pressable
                    style={[styles.carryCard, carrying && styles.carryCardActive]}
                    onPress={() => { Haptics.selectionAsync(); setCarrying(true); }}
                  >
                    <MaterialIcons name="all-inclusive" size={20} color={carrying ? theme.primary : theme.textMuted} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.carryLabel, carrying && { color: theme.primary }]}>Carry {activeEssence.title}</Text>
                      <Text style={styles.carrySub}>
                        {activeEssence.carriedCycles > 0
                          ? `Tended for ${activeEssence.carriedCycles + 1} moons`
                          : 'The work continues'}
                      </Text>
                    </View>
                    {carrying ? <MaterialIcons name="check-circle" size={20} color={theme.primary} /> : null}
                  </Pressable>

                  <Pressable
                    style={styles.newEssenceLink}
                    onPress={() => { Haptics.selectionAsync(); setChoosingNew(true); setCarrying(false); }}
                  >
                    <Text style={styles.newEssenceLinkText}>Set a new essence instead</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.stepTitle}>This moon, what is the work?</Text>

                  <View style={styles.polarityRow}>
                    {POLARITIES.map(p => (
                      <Pressable
                        key={p.id}
                        style={[styles.polarityCard, polarity === p.id && { borderColor: p.color, backgroundColor: p.color + '18' }]}
                        onPress={() => { Haptics.selectionAsync(); setPolarity(p.id); }}
                      >
                        <MaterialIcons name={p.icon as any} size={22} color={polarity === p.id ? p.color : theme.textMuted} />
                        <Text style={[styles.polarityLabel, polarity === p.id && { color: p.color }]}>{p.label}</Text>
                        <Text style={styles.polaritySub}>{p.sub}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>NAME THE ESSENCE</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.essenceInput}
                      value={essenceTitle}
                      onChangeText={setEssenceTitle}
                      placeholder="Abundance. Peace in my home. Freedom from fear."
                      placeholderTextColor={theme.textMuted}
                      returnKeyType="done"
                    />
                  </View>
                  <Text style={styles.hint}>Not a goal. A direction. The tangible asks come later, in your rituals.</Text>

                  {activeEssence ? (
                    <Pressable
                      style={styles.newEssenceLink}
                      onPress={() => { Haptics.selectionAsync(); setChoosingNew(false); setPolarity(null); setEssenceTitle(''); }}
                    >
                      <Text style={styles.newEssenceLinkText}>Keep carrying {activeEssence.title}</Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </ScrollView>
          )}

          {/* ─────────── Step 1: the workings ─────────── */}
          {step === 1 && (
            <ScrollView contentContainerStyle={styles.stepWrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Moon size={120} hero phaseIndex={1} style={{ marginBottom: 14 }} />
              <Text style={styles.stepTitle}>Choose the rites that serve it</Text>
              <Text style={styles.stepSub}>
                From your practice, or make new ones. Invite work sits best in the waxing half, release work in the waning.
              </Text>

              {workingRituals.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No workings yet. Cast your first from the Cauldron, then return to plant it.</Text>
                </View>
              ) : (
                workingRituals.map(r => {
                  const selected = selectedIds.includes(r.id);
                  const catId = (r.categories && r.categories[0]) || r.category || '';
                  const color = resolveCategoryColor(catId, categoryColors, categories);
                  const needsAsk = selected && !r.tangibleOutcome?.trim();
                  return (
                    <View key={r.id} style={{ width: '100%' }}>
                      <Pressable
                        style={[styles.riteCard, selected && { borderColor: color, backgroundColor: color + '14' }]}
                        onPress={() => toggleRitual(r.id)}
                      >
                        <View style={[styles.riteDot, { backgroundColor: color }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.riteName}>{cleanName(r.name)}</Text>
                          {r.tangibleOutcome?.trim()
                            ? <Text style={styles.riteAsk} numberOfLines={1}>{r.tangibleOutcome}</Text>
                            : <Text style={styles.riteAskMissing}>No ask named yet</Text>}
                        </View>
                        {selected
                          ? <MaterialIcons name="check-circle" size={20} color={color} />
                          : <View style={styles.riteUnchecked} />}
                      </Pressable>
                      {needsAsk ? (
                        <View style={styles.askInputWrap}>
                          <Text style={styles.askInputLabel}>What would tell you it worked?</Text>
                          <TextInput
                            style={styles.askInput}
                            value={askDrafts[r.id] || ''}
                            onChangeText={t => setAskDrafts(prev => ({ ...prev, [r.id]: t }))}
                            placeholder="The promotion lands. £2k arrives."
                            placeholderTextColor={theme.textMuted}
                          />
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}

              {standingRituals.length > 0 ? (
                <>
                  <View style={styles.standingDivider}>
                    <View style={styles.standingDividerLine} />
                    <Text style={styles.standingDividerText}>YOUR STANDING RITES HOLD THE PRACTICE</Text>
                    <View style={styles.standingDividerLine} />
                  </View>
                  {standingRituals.map(r => (
                    <View key={r.id} style={styles.standingCard}>
                      <MaterialIcons name="local-fire-department" size={16} color={theme.textMuted} />
                      <Text style={styles.standingName}>{cleanName(r.name)}</Text>
                      <Text style={styles.standingTag}>always on</Text>
                    </View>
                  ))}
                </>
              ) : null}

              <View style={{ height: 40 }} />
            </ScrollView>
          )}

          {/* ─────────── Step 2: seal ─────────── */}
          {step === 2 && (
            <ScrollView contentContainerStyle={styles.stepWrap} showsVerticalScrollIndicator={false}>
              <View style={{ marginBottom: 14 }}><Spark size={40} /></View>
              <Text style={styles.stepTitle}>The cycle is ready to plant</Text>

              <View style={styles.summaryCard}>
                <View style={styles.summaryEssenceRow}>
                  {displayPolarity ? (
                    <View style={[styles.polarityPill, { backgroundColor: (POLARITIES.find(p => p.id === displayPolarity)?.color || theme.primary) + '22' }]}>
                      <Text style={[styles.polarityPillText, { color: POLARITIES.find(p => p.id === displayPolarity)?.color || theme.primary }]}>
                        {POLARITIES.find(p => p.id === displayPolarity)?.label}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={styles.summaryEssence}>{displayEssence || 'No essence set'}</Text>
                </View>

                <View style={styles.summaryDivider} />

                {selectedRituals.length === 0 ? (
                  <Text style={styles.summaryEmptyRites}>No rites chosen yet. The standing rites still hold the practice.</Text>
                ) : (
                  selectedRituals.map(r => (
                    <View key={r.id} style={styles.summaryRiteRow}>
                      <MaterialIcons name="auto-fix-high" size={14} color={theme.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.summaryRiteName}>{cleanName(r.name)}</Text>
                        {(r.tangibleOutcome?.trim() || askDrafts[r.id]?.trim()) ? (
                          <Text style={styles.summaryRiteAsk} numberOfLines={1}>
                            {r.tangibleOutcome?.trim() || askDrafts[r.id]?.trim()}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  ))
                )}
              </View>

              <Text style={styles.sealCopy}>
                {selectedRituals.length > 0
                  ? `${selectedRituals.length} rite${selectedRituals.length === 1 ? '' : 's'} across the coming moon. The waxing begins.`
                  : 'The waxing begins. Rites can join the cycle at any time.'}
              </Text>
            </ScrollView>
          )}

          {/* Sticky CTA — the seal is the screen's one gold moment */}
          <View style={styles.stickyBottom}>
            <Pressable
              style={[styles.btn, step === 0 && !essenceReady && styles.btnDisabled]}
              onPress={step === 0 ? (essenceReady ? goNext : undefined) : step === 1 ? goNext : sealCycle}
            >
              <LinearGradient
                colors={step === 2 ? ['#E8C88AEE', '#C9A84CEE'] : [theme.primary + 'EE', theme.primaryDark + 'EE']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}
              >
                <Text style={[styles.btnText, step === 2 && { color: '#2A1F0A' }]}>
                  {step === 0 ? 'Continue' : step === 1 ? (selectedIds.length > 0 ? `Plant ${selectedIds.length} rite${selectedIds.length === 1 ? '' : 's'}` : 'Continue without rites') : 'Seal the cycle'}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>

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
  dots: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  dot: { borderRadius: 5 },
  dotDone: { width: 7, height: 7, backgroundColor: theme.primary + 'AA' },
  dotActive: { width: 10, height: 10, backgroundColor: theme.primary },
  dotInactive: { width: 7, height: 7, backgroundColor: 'rgba(255,255,255,0.18)' },

  stepWrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 120 },
  moonGlyph: { fontFamily: F.sans, fontSize: 44, marginBottom: 12 },
  ceremonyLabel: {
    fontFamily: F.sansSemi,
    fontSize: 10, color: theme.textMuted,
    letterSpacing: 1.6, marginBottom: 16,
  },
  stepTitle: {
    fontFamily: F.display,
    fontSize: 28, color: '#F7EEF9', textAlign: 'center', marginBottom: 8,
  },
  essenceEcho: {
    fontFamily: F.displayItalic,
    fontSize: 32, color: theme.primary, textAlign: 'center', marginBottom: 10,
  },
  stepSub: {
    fontFamily: F.sans,
    fontSize: 14, color: theme.textMuted, textAlign: 'center',
    lineHeight: 21, marginBottom: 24, paddingHorizontal: 8,
  },

  carryCard: {
    width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surface, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: theme.border, marginBottom: 14,
  },
  carryCardActive: { borderColor: theme.primary, backgroundColor: theme.primary + '12' },
  carryLabel: { fontFamily: F.sansSemi, fontSize: 16, color: theme.textPrimary },
  carrySub: { fontFamily: F.sans, fontSize: 12, color: theme.textMuted, marginTop: 2 },
  newEssenceLink: { paddingVertical: 10 },
  newEssenceLinkText: { fontFamily: F.sans, fontSize: 13, color: theme.textMuted, textDecorationLine: 'underline' },

  polarityRow: { flexDirection: 'row', gap: 8, width: '100%', marginBottom: 24 },
  polarityCard: {
    flex: 1, alignItems: 'center', gap: 4,
    backgroundColor: theme.surface, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 6,
    borderWidth: 1, borderColor: theme.border,
  },
  polarityLabel: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textPrimary },
  polaritySub: { fontFamily: F.sans, fontSize: 10, color: theme.textMuted, textAlign: 'center' },

  fieldLabel: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', textTransform: 'uppercase' as const, marginBottom: 10, alignSelf: 'flex-start' },
  inputBox: {
    width: '100%', borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)', marginBottom: 12,
  },
  essenceInput: {
    fontFamily: F.display,
    fontSize: 21, color: '#F7EEF9',
    padding: 16, textAlign: 'center',
  },
  hint: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, textAlign: 'center', lineHeight: 20 },

  emptyBox: {
    width: '100%', padding: 20, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: theme.border,
  },
  emptyText: { fontFamily: F.sans, fontSize: 13, color: theme.textMuted, textAlign: 'center', lineHeight: 19 },

  riteCard: {
    width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: theme.border, marginBottom: 8,
  },
  riteDot: { width: 8, height: 8, borderRadius: 4 },
  riteName: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textPrimary },
  riteAsk: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, marginTop: 2 },
  riteAskMissing: { fontFamily: F.sans, fontSize: 12, color: theme.textMuted, marginTop: 2 },
  riteUnchecked: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: theme.border },

  askInputWrap: {
    marginTop: -4, marginBottom: 10, marginLeft: 20,
    paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: theme.primary + '55',
  },
  askInputLabel: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textSecondary, marginBottom: 6 },
  askInput: {
    fontFamily: F.sans,
    fontSize: 14, color: '#F7EEF9', backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 10, padding: 12, borderWidth: 1, borderColor: theme.border,
  },

  standingDivider: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 10, width: '100%' },
  standingDividerLine: { flex: 1, height: 1, backgroundColor: theme.border },
  standingDividerText: { fontFamily: F.sansSemi, fontSize: 9, color: theme.textMuted, letterSpacing: 1 },
  standingCard: {
    width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', marginBottom: 6,
  },
  standingName: { fontFamily: F.sans, flex: 1, fontSize: 13, color: theme.textSecondary },
  standingTag: { fontFamily: F.sans, fontSize: 10, color: theme.textMuted },

  summaryCard: {
    width: '100%', backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14, padding: 18,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.18)', marginBottom: 20, marginTop: 8,
  },
  summaryEssenceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  polarityPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  polarityPillText: { fontFamily: F.sansSemi, fontSize: 11 },
  summaryEssence: {
    fontFamily: F.displayItalic,
    flex: 1, fontSize: 23, color: '#F7EEF9',
  },
  summaryDivider: { height: 1, backgroundColor: theme.border, marginVertical: 14 },
  summaryEmptyRites: { fontFamily: F.displayItalic, fontSize: 15, color: theme.textMuted, lineHeight: 21 },
  summaryRiteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  summaryRiteName: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textPrimary },
  summaryRiteAsk: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, marginTop: 1 },
  sealCopy: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, textAlign: 'center', lineHeight: 21, paddingHorizontal: 12 },

  stickyBottom: { position: 'absolute', bottom: 28, left: 24, right: 24 },
  btn: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  btnDisabled: { opacity: 0.38 },
  btnGrad: { paddingVertical: 16, alignItems: 'center', borderRadius: 14 },
  btnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#1A0D33' },
});
