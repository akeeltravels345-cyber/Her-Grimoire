import React, { useState, useMemo, useEffect } from 'react';
import {
  View, Text, Pressable, TextInput, StyleSheet, Platform,
  KeyboardAvoidingView, ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { useApp } from '../contexts/AppContext';
import StarField from '../components/StarField';
import { resolveCategoryColor } from '../utils/categoryHelpers';
import { formatShortDate, formatWeekdayShort, formatMonthShort } from '../utils/dateHelpers';
import { F } from '../components/rd';

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const SCHEDULE_OPTIONS = [
  { id: 'as_needed', label: 'Specific Date', icon: 'more-time' },
  { id: 'daily',     label: 'Daily',    icon: 'today' },
  { id: 'weekly',    label: 'Weekly',   icon: 'date-range' },
  { id: 'monthly',   label: 'Monthly',  icon: 'calendar-month' },
] as const;

const DATE_OPTIONS = (() => {
  const dates: Date[] = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (let i = 0; i < 60; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    dates.push(d);
  }
  return dates;
})();

type QuickRitual = {
  tempId: string;
  name: string;
  category: string;
  schedule: 'daily' | 'weekly' | 'monthly' | 'as_needed';
  scheduledDate: Date | null;
  consecutiveDays?: number;
  ask: string;        // tangible outcome; feeds the Results tracking
  resources: string;  // comma/line separated; becomes the ritual's ingredients
};

type Step = 1 | 2 | 3 | 4;
const TOTAL_STEPS = 4;

export default function MonthlyIntentionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setIntentionForMonth, getIntentionForMonth, viewingMonth, goToMonth, addRitual, addLibraryRitual, libraryRituals, categories, categoryColors } = useApp();

  // Parse viewing month into year and month index
  const [year, monthNum] = viewingMonth.split('-');
  const monthIndex = parseInt(monthNum) - 1;
  const monthLabel = `${MONTH_NAMES[monthIndex]} ${year}`;

  // Load existing intention for this month
  const existingIntention = getIntentionForMonth(viewingMonth);

  const [step, setStep] = useState<Step>(1);

  // Step 1 — Call in
  const [callIn, setCallIn] = useState(existingIntention.intention);
  // Step 2 — Release
  const [release, setRelease] = useState(existingIntention.release);
  // Step 3 — Anchor (rituals intention)
  const [anchor, setAnchor] = useState(existingIntention.ritualIntention);
  // Step 4 — Quick schedule
  const [queuedRituals, setQueuedRituals] = useState<QuickRitual[]>([]);
  const [addingRitual, setAddingRitual] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickCategory, setQuickCategory] = useState(categories[0]?.id || '');
  const [quickSchedule, setQuickSchedule] = useState<'daily' | 'weekly' | 'monthly' | 'as_needed'>('as_needed');
  const [quickDate, setQuickDate] = useState<Date | null>(null);
  const [quickConsecutive, setQuickConsecutive] = useState(1);
  const [quickAsk, setQuickAsk] = useState('');
  const [quickResources, setQuickResources] = useState('');

  const todayDateString = useMemo(() => new Date().toDateString(), []);

  // Update form when viewing month changes
  useEffect(() => {
    const intention = getIntentionForMonth(viewingMonth);
    setCallIn(intention.intention);
    setRelease(intention.release);
    setAnchor(intention.ritualIntention);
    setStep(1);  // Reset to first step
    setQueuedRituals([]);  // Clear queued rituals when switching months
  }, [viewingMonth]);

  const canGoNext: Record<Step, boolean> = {
    1: callIn.trim().length > 0,
    2: release.trim().length > 0,
    3: anchor.trim().length > 0,
    4: true, // step 4 is always skippable
  };

  const canAddQuick = quickName.trim().length > 0 && (
    quickSchedule === 'as_needed'
      ? (quickConsecutive <= 1 || quickDate !== null)
      : quickDate !== null
  );

  const goNext = () => {
    if (step < TOTAL_STEPS) {
      setStep((step + 1) as Step);
      Haptics.selectionAsync();
    }
  };

  const goBack = () => {
    if (addingRitual) { setAddingRitual(false); resetQuickForm(); return; }
    if (step > 1) { setStep((step - 1) as Step); Haptics.selectionAsync(); }
  };

  const resetQuickForm = () => {
    setQuickName('');
    setQuickCategory(categories[0]?.id || '');
    setQuickSchedule('as_needed');
    setQuickDate(null);
    setQuickConsecutive(1);
    setQuickAsk('');
    setQuickResources('');
  };

  const handleAddQuick = () => {
    if (!canAddQuick) return;
    setQueuedRituals(prev => [...prev, {
      tempId: Date.now().toString(),
      name: quickName.trim(),
      category: quickCategory,
      schedule: quickSchedule,
      scheduledDate: quickDate,
      consecutiveDays: quickSchedule === 'as_needed' && quickConsecutive > 1 ? quickConsecutive : undefined,
      ask: quickAsk.trim(),
      resources: quickResources.trim(),
    }]);
    resetQuickForm();
    setAddingRitual(false);
    Haptics.selectionAsync();
  };

  const removeQueued = (tempId: string) => {
    setQueuedRituals(prev => prev.filter(r => r.tempId !== tempId));
    Haptics.selectionAsync();
  };

  const handleFinish = () => {
    // Save intention for the viewing month
    setIntentionForMonth(viewingMonth, callIn.trim(), release.trim(), anchor.trim());

    // Schedule queued rituals. Each one also lands in the Library (the
    // spellbook) so it can be found and re-cast later; same-named entries
    // are reused rather than duplicated.
    queuedRituals.forEach(r => {
      const ingredients = r.resources
        ? r.resources.split(/[,\n]/).map(i => i.trim()).filter(Boolean)
        : [];
      const existing = libraryRituals.find(l => l.name.trim().toLowerCase() === r.name.trim().toLowerCase());
      const libraryId = existing ? existing.id : addLibraryRitual({
        name: r.name,
        type: r.ask ? 'working' : undefined,
        categories: r.category ? [r.category] : [],
        deities: [],
        description: '',
        intention: callIn.trim(),
        tangibleOutcome: r.ask,
        ingredients: ingredients.length > 0 ? ingredients : undefined,
        schedule: r.schedule,
      });
      addRitual({
        libraryId,
        name: r.name,
        // An explicit ask means outcome-directed (working) ritual, whatever the
        // category; otherwise the category-based inference decides.
        type: r.ask ? 'working' : undefined,
        categories: r.category ? [r.category] : [],
        deities: [],
        description: '',
        // The ask drives the Results tracking: a ritual with a tangible
        // outcome gets a manifestation ("Asked") created for it.
        tangibleOutcome: r.ask,
        ingredients: ingredients.length > 0 ? ingredients : undefined,
        schedule: r.schedule,
        scheduledDate: r.scheduledDate?.toISOString(),
        intention: callIn.trim(),
        status: 'scheduled',
        consecutiveDays: r.consecutiveDays,
      });
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/(tabs)');
  };

  const stepTitles: Record<Step, string> = {
    1: 'Call In',
    2: 'Release',
    3: 'Anchor',
    4: 'Schedule',
  };

  const stepQuestions: Record<Step, string> = {
    1: `What do you want ${monthLabel} to bring?`,
    2: 'What are you ready to leave behind?',
    3: 'What rituals will hold your work this month?',
    4: `Schedule your first rituals for ${monthLabel}`,
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={[theme.primary + '28', theme.primary + '10', 'transparent']}
        locations={[0, 0.4, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320, zIndex: 0 }}
        pointerEvents="none"
      />
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <StarField starCount={40} showShootingStar={false} />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 32, flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Top row */}
            <View style={styles.topRow}>
              {(step > 1 || addingRitual) ? (
                <Pressable onPress={goBack} style={styles.backBtn} hitSlop={12}>
                  <MaterialIcons name="chevron-left" size={20} color={theme.textMuted} />
                </Pressable>
              ) : <View style={{ width: 40 }} />}
              <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={12}>
                <MaterialIcons name="close" size={20} color={theme.textMuted} />
              </Pressable>
            </View>

            {/* Progress bar */}
            <View style={styles.progressRow}>
              {([1, 2, 3, 4] as Step[]).map((s, i) => (
                <React.Fragment key={s}>
                  <View style={[styles.progressDot, step >= s && styles.progressDotActive]}>
                    {step > s ? (
                      <MaterialIcons name="check" size={8} color={theme.background} />
                    ) : null}
                  </View>
                  {i < 3 && <View style={[styles.progressBar, step > s && styles.progressBarActive]} />}
                </React.Fragment>
              ))}
            </View>
            <Text style={styles.stepLabel}>{stepTitles[step]} · Step {step} of {TOTAL_STEPS}</Text>

            {/* Month navigation */}
            <View style={styles.monthNav}>
              <Pressable onPress={() => goToMonth(-1)} hitSlop={12}>
                <MaterialIcons name="chevron-left" size={24} color={theme.primary} />
              </Pressable>
              <Text style={styles.monthNavLabel}>{monthLabel}</Text>
              <Pressable onPress={() => goToMonth(1)} hitSlop={12}>
                <MaterialIcons name="chevron-right" size={24} color={theme.primary} />
              </Pressable>
            </View>

            {/* Month header */}
            <Text style={styles.monthTitle}>{monthLabel}</Text>
            <Text style={styles.subtitle}>A new chapter begins</Text>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
            </View>

            {/* ── STEP 1: Call In ── */}
            {step === 1 && (
              <>
                <Text style={styles.question}>{stepQuestions[1]}</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.diaryInput}
                    value={callIn}
                    onChangeText={setCallIn}
                    placeholder="Write freely: abundance, clarity, love, healing..."
                    placeholderTextColor={theme.textMuted}
                    multiline
                    textAlignVertical="top"
                    autoFocus
                  />
                </View>
                <View style={{ flex: 1 }} />
                <Pressable
                  style={[styles.nextBtn, !canGoNext[1] && styles.nextBtnDisabled]}
                  onPress={goNext}
                  disabled={!canGoNext[1]}
                >
                  <Text style={[styles.nextBtnText, !canGoNext[1] && styles.nextBtnTextDisabled]}>
                    Continue →
                  </Text>
                </Pressable>
              </>
            )}

            {/* ── STEP 2: Release ── */}
            {step === 2 && (
              <>
                <Text style={styles.question}>{stepQuestions[2]}</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.diaryInput}
                    value={release}
                    onChangeText={setRelease}
                    placeholder="Fear, stagnation, a pattern, a person's energy..."
                    placeholderTextColor={theme.textMuted}
                    multiline
                    textAlignVertical="top"
                    autoFocus
                  />
                </View>
                <View style={{ flex: 1 }} />
                <Pressable
                  style={[styles.nextBtn, !canGoNext[2] && styles.nextBtnDisabled]}
                  onPress={goNext}
                  disabled={!canGoNext[2]}
                >
                  <Text style={[styles.nextBtnText, !canGoNext[2] && styles.nextBtnTextDisabled]}>
                    Continue →
                  </Text>
                </Pressable>
              </>
            )}

            {/* ── STEP 3: Anchor ── */}
            {step === 3 && (
              <>
                <Text style={styles.question}>{stepQuestions[3]}</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.diaryInput}
                    value={anchor}
                    onChangeText={setAnchor}
                    placeholder="List the spells, rituals, or practices calling to you..."
                    placeholderTextColor={theme.textMuted}
                    multiline
                    textAlignVertical="top"
                    autoFocus
                  />
                </View>
                <View style={{ flex: 1 }} />
                <Pressable
                  style={[styles.nextBtn, !canGoNext[3] && styles.nextBtnDisabled]}
                  onPress={goNext}
                  disabled={!canGoNext[3]}
                >
                  <Text style={[styles.nextBtnText, !canGoNext[3] && styles.nextBtnTextDisabled]}>
                    Continue →
                  </Text>
                </Pressable>
              </>
            )}

            {/* ── STEP 4: Schedule ── */}
            {step === 4 && (
              <>
                <Text style={styles.question}>{stepQuestions[4]}</Text>

                {/* Queued rituals */}
                {queuedRituals.map(r => {
                  const catColor = resolveCategoryColor(r.category, categoryColors, categories);
                  const cat = categories.find(c => c.id === r.category);
                  return (
                    <View key={r.tempId} style={styles.queuedCard}>
                      <View style={[styles.queuedCatBar, { backgroundColor: catColor }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.queuedName}>{r.name}</Text>
                        <Text style={styles.queuedMeta}>
                          {cat?.name} · {r.schedule === 'as_needed' ? 'Specific Date' : r.schedule.charAt(0).toUpperCase() + r.schedule.slice(1)}
                          {r.scheduledDate ? ` · ${formatShortDate(r.scheduledDate)}` : ''}
                        </Text>
                        {r.ask ? (
                          <Text style={styles.queuedMeta} numberOfLines={1}>🙏 {r.ask}</Text>
                        ) : null}
                      </View>
                      <Pressable onPress={() => removeQueued(r.tempId)} hitSlop={10}>
                        <MaterialIcons name="close" size={18} color={theme.textMuted} />
                      </Pressable>
                    </View>
                  );
                })}

                {/* Quick-add form */}
                {addingRitual ? (
                  <View style={styles.quickAddCard}>
                    <Text style={styles.quickAddLabel}>RITUAL NAME</Text>
                    <TextInput
                      style={styles.quickAddInput}
                      value={quickName}
                      onChangeText={setQuickName}
                      placeholder="e.g., Full Moon Money Spell"
                      placeholderTextColor={theme.textMuted}
                      autoFocus
                    />

                    <Text style={styles.quickAddLabel}>THE ASK <Text style={styles.quickOptional}>(what should it bring?)</Text></Text>
                    <TextInput
                      style={styles.quickAddInput}
                      value={quickAsk}
                      onChangeText={setQuickAsk}
                      placeholder="A specific result, e.g. Receive $5,000 within 30 days"
                      placeholderTextColor={theme.textMuted}
                      multiline
                    />

                    <Text style={styles.quickAddLabel}>WHAT YOU&#39;LL NEED <Text style={styles.quickOptional}>(optional)</Text></Text>
                    <TextInput
                      style={styles.quickAddInput}
                      value={quickResources}
                      onChangeText={setQuickResources}
                      placeholder="Green candle, bay leaves, cinnamon..."
                      placeholderTextColor={theme.textMuted}
                      multiline
                    />

                    <Text style={styles.quickAddLabel}>CATEGORY</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {categories.map(cat => {
                          const catColor = resolveCategoryColor(cat.id, categoryColors, categories);
                          const isActive = quickCategory === cat.id;
                          return (
                            <Pressable
                              key={cat.id}
                              style={[styles.quickChip, isActive && { backgroundColor: catColor + '22', borderColor: catColor }]}
                              onPress={() => { setQuickCategory(cat.id); Haptics.selectionAsync(); }}
                            >
                              <MaterialIcons
                                name={cat.icon as keyof typeof MaterialIcons.glyphMap}
                                size={14}
                                color={isActive ? catColor : theme.textMuted}
                              />
                              <Text style={[styles.quickChipText, isActive && { color: catColor }]}>{cat.name}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </ScrollView>

                    <Text style={styles.quickAddLabel}>SCHEDULE</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                      {SCHEDULE_OPTIONS.map(opt => (
                        <Pressable
                          key={opt.id}
                          style={[styles.quickChip, quickSchedule === opt.id && styles.quickChipActive]}
                          onPress={() => { setQuickSchedule(opt.id); setQuickDate(null); Haptics.selectionAsync(); }}
                        >
                          <MaterialIcons
                            name={opt.icon as keyof typeof MaterialIcons.glyphMap}
                            size={14}
                            color={quickSchedule === opt.id ? theme.primary : theme.textMuted}
                          />
                          <Text style={[styles.quickChipText, quickSchedule === opt.id && { color: theme.primary }]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    {quickSchedule === 'as_needed' && (
                      <>
                        <Text style={styles.quickAddLabel}>CONSECUTIVE DAYS</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                          <Pressable
                            onPress={() => setQuickConsecutive(d => Math.max(1, d - 1))}
                            hitSlop={10}
                            style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface }}
                          >
                            <MaterialIcons name="remove" size={18} color={quickConsecutive <= 1 ? theme.textMuted : theme.textPrimary} />
                          </Pressable>
                          <Text style={{ fontFamily: F.display, fontSize: 24, color: theme.textPrimary, minWidth: 32, textAlign: 'center' }}>{quickConsecutive}</Text>
                          <Pressable
                            onPress={() => setQuickConsecutive(d => Math.min(30, d + 1))}
                            hitSlop={10}
                            style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface }}
                          >
                            <MaterialIcons name="add" size={18} color={theme.textPrimary} />
                          </Pressable>
                          <Text style={{ fontFamily: F.sans, fontSize: 13, color: theme.textMuted, flex: 1 }}>
                            {quickConsecutive === 1 ? 'Single cast' : `${quickConsecutive}-day sequence`}
                          </Text>
                        </View>
                        {quickConsecutive > 1 && (
                          <>
                            <Text style={styles.quickAddLabel}>START DATE</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                              <View style={{ flexDirection: 'row', gap: 8, paddingRight: 16 }}>
                                {DATE_OPTIONS.map((d, i) => {
                                  const dateStr = d.toDateString();
                                  const isSelected = quickDate?.toDateString() === dateStr;
                                  const isToday = dateStr === todayDateString;
                                  return (
                                    <Pressable
                                      key={i}
                                      style={[styles.datePill, isSelected && styles.datePillActive]}
                                      onPress={() => { setQuickDate(d); Haptics.selectionAsync(); }}
                                    >
                                      <Text style={[styles.datePillDay, isSelected && styles.datePillTextActive]}>
                                        {isToday ? 'Today' : formatWeekdayShort(d)}
                                      </Text>
                                      <Text style={[styles.datePillNum, isSelected && styles.datePillTextActive]}>
                                        {d.getDate()}
                                      </Text>
                                      <Text style={[styles.datePillMonth, isSelected && styles.datePillTextActive]}>
                                        {formatMonthShort(d)}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            </ScrollView>
                          </>
                        )}
                      </>
                    )}

                    {quickSchedule !== 'as_needed' && (
                      <>
                        <Text style={styles.quickAddLabel}>START DATE</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                          <View style={{ flexDirection: 'row', gap: 8, paddingRight: 16 }}>
                            {DATE_OPTIONS.map((d, i) => {
                              const dateStr = d.toDateString();
                              const isSelected = quickDate?.toDateString() === dateStr;
                              const isToday = dateStr === todayDateString;
                              return (
                                <Pressable
                                  key={i}
                                  style={[styles.datePill, isSelected && styles.datePillActive]}
                                  onPress={() => { setQuickDate(d); Haptics.selectionAsync(); }}
                                >
                                  <Text style={[styles.datePillDay, isSelected && styles.datePillTextActive]}>
                                    {isToday ? 'Today' : formatWeekdayShort(d)}
                                  </Text>
                                  <Text style={[styles.datePillNum, isSelected && styles.datePillTextActive]}>
                                    {d.getDate()}
                                  </Text>
                                  <Text style={[styles.datePillMonth, isSelected && styles.datePillTextActive]}>
                                    {formatMonthShort(d)}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </ScrollView>
                      </>
                    )}

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Pressable
                        style={{ flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: 12, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }}
                        onPress={() => { setAddingRitual(false); resetQuickForm(); }}
                      >
                        <Text style={{ fontFamily: F.sansSemi, fontSize: 14, color: theme.textMuted }}>Cancel</Text>
                      </Pressable>
                      <Pressable
                        style={[{ flex: 2, paddingVertical: 14, alignItems: 'center', borderRadius: 12, backgroundColor: theme.primary }, !canAddQuick && { backgroundColor: theme.surfaceLight }]}
                        onPress={handleAddQuick}
                        disabled={!canAddQuick}
                      >
                        <Text style={{ fontFamily: F.sansSemi, fontSize: 14, color: canAddQuick ? theme.background : theme.textMuted }}>
                          Add Ritual
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable style={styles.addRitualBtn} onPress={() => { setAddingRitual(true); Haptics.selectionAsync(); }}>
                    <MaterialIcons name="add" size={20} color={theme.primary} />
                    <Text style={styles.addRitualBtnText}>Add a ritual for {monthLabel}</Text>
                  </Pressable>
                )}

                <View style={{ flex: 1 }} />

                {queuedRituals.length > 0 && (
                  <Text style={styles.scheduledHint}>
                    {queuedRituals.length} ritual{queuedRituals.length !== 1 ? 's' : ''} ready to schedule
                  </Text>
                )}

                <Pressable style={styles.finishBtn} onPress={handleFinish}>
                  <LinearGradient
                    colors={['#C9A84C', '#B89530', '#A88520']}
                    style={styles.finishBtnGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Text style={styles.finishBtnText}>
                      {queuedRituals.length > 0 ? `Begin ${monthLabel}` : `Begin ${monthLabel} (no rituals) →`}
                    </Text>
                  </LinearGradient>
                </Pressable>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const serifFont = theme.fonts.serif;

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, marginBottom: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  closeBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },

  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 16 },
  monthNavLabel: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textSecondary, textAlign: 'center', minWidth: 120 },

  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  progressDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1.5, borderColor: 'rgba(201,160,220,0.3)', alignItems: 'center', justifyContent: 'center' },
  progressDotActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  progressBar: { width: 40, height: 2, backgroundColor: 'rgba(255,255,255,0.10)', marginHorizontal: 4 },
  progressBarActive: { backgroundColor: theme.primary },
  stepLabel: { fontFamily: F.sansSemi, fontSize: 11, color: theme.textMuted, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 24 },

  monthTitle: { fontSize: 34, color: '#F7EEF9', textAlign: 'center', fontFamily: F.display, textShadowColor: 'rgba(245,213,224,0.35)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 20, marginBottom: 6 },
  subtitle: { fontFamily: F.displayItalic, fontSize: 16, color: theme.textSecondary, textAlign: 'center', marginBottom: 20 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 28, paddingHorizontal: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(201,160,220,0.25)' },
  dividerStar: { fontFamily: F.sans, fontSize: 14, color: theme.primary },

  question: { fontFamily: F.displayItalic, fontSize: 23, color: '#F7EEF9', lineHeight: 33, textAlign: 'center', marginBottom: 24, paddingHorizontal: 8 },
  inputWrapper: { borderColor: 'rgba(201,160,220,0.2)', borderWidth: 1, borderRadius: 12, padding: 16, backgroundColor: 'rgba(255,255,255,0.03)', minHeight: 160 },
  diaryInput: { fontFamily: F.display, fontSize: 18, color: '#F7EEF9', lineHeight: 29, minHeight: 140, padding: 0 },

  nextBtn: { backgroundColor: theme.primary, borderRadius: 14, paddingVertical: 18, alignItems: 'center', marginTop: 20 },
  nextBtnDisabled: { backgroundColor: theme.surfaceLight },
  nextBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#1A0D33' },
  nextBtnTextDisabled: { color: theme.textMuted },

  // Step 4 — queued rituals
  queuedCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 12, marginBottom: 8, padding: 12, gap: 10, borderWidth: 1, borderColor: theme.border, overflow: 'hidden' },
  queuedCatBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  queuedName: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textPrimary },
  queuedMeta: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted, marginTop: 2 },

  addRitualBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 14, borderWidth: 1.5, borderColor: theme.primary + '50', borderStyle: 'dashed', marginBottom: 12 },
  addRitualBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: theme.primary },

  // Quick add form
  quickAddCard: { backgroundColor: theme.surface, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: theme.border },
  quickAddLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  quickOptional: { fontFamily: F.sans, fontSize: 10, color: theme.textMuted, textTransform: 'none', letterSpacing: 0 },
  quickAddInput: { fontFamily: F.sans, backgroundColor: theme.background, borderRadius: 10, padding: 12, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border, marginBottom: 14 },
  quickChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border },
  quickChipActive: { backgroundColor: theme.primary + '15', borderColor: theme.primary },
  quickChipText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textMuted },

  // Date pills
  datePill: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: theme.background, borderWidth: 1.5, borderColor: theme.border, minWidth: 54 },
  datePillActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  datePillDay: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, marginBottom: 2 },
  datePillNum: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary },
  datePillMonth: { fontFamily: F.sans, fontSize: 10, color: theme.textMuted, marginTop: 2 },
  datePillTextActive: { color: theme.background },

  scheduledHint: { fontFamily: F.displayItalic, fontSize: 15, color: theme.primary, textAlign: 'center', marginBottom: 12 },

  finishBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 8 },
  finishBtnGradient: { paddingVertical: 18, alignItems: 'center', borderRadius: 14 },
  finishBtnText: { fontFamily: F.display, fontSize: 18, color: '#1C0E3A', letterSpacing: 0.3 },
});
