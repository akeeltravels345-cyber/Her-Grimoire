import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { nextPhaseIndexDate } from '../utils/moonPhase';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import type { LibraryRitual } from '../services/mockData';
import { useApp } from '../contexts/AppContext';
import { resolveCategoryColor, resolveCategory } from '../utils/categoryHelpers';
import { useAlert } from '@/template';
import GradientScreen from '../components/GradientScreen';
import StepsEditor from '../components/StepsEditor';
import ImageDisplay from '../components/ImageDisplay';
import SimpleCalendarPicker from '../components/SimpleCalendarPicker';
import { formatDateWithLongDay } from '../utils/dateHelpers';
import { F, Moon } from '../components/rd';

const scheduleOptions = [
  { id: 'daily',      label: 'Daily',      icon: 'today' },
  { id: 'weekly',     label: 'Weekly',     icon: 'date-range' },
  { id: 'monthly',    label: 'Monthly',    icon: 'calendar-month' },
  { id: 'moon_phase', label: 'Moon Phase', icon: 'nightlight-round' },
  { id: 'as_needed',  label: 'Specific Date',   icon: 'more-time' },
] as const;

const MOON_PHASES = [
  { index: 0, name: 'New Moon',        emoji: '🌑', energy: 'Intentions & new beginnings' },
  { index: 1, name: 'Waxing Crescent', emoji: '🌒', energy: 'Building momentum' },
  { index: 2, name: 'First Quarter',   emoji: '🌓', energy: 'Taking action' },
  { index: 3, name: 'Waxing Gibbous',  emoji: '🌔', energy: 'Refinement & growth' },
  { index: 4, name: 'Full Moon',       emoji: '🌕', energy: 'Manifestation & release' },
  { index: 5, name: 'Waning Gibbous',  emoji: '🌖', energy: 'Gratitude & sharing' },
  { index: 6, name: 'Last Quarter',    emoji: '🌗', energy: 'Releasing & letting go' },
  { index: 7, name: 'Waning Crescent', emoji: '🌘', energy: 'Rest & surrender' },
];

function getNextMoonPhaseDate(targetPhaseIndex: number): Date {
  const next = nextPhaseIndexDate(targetPhaseIndex);
  next.setHours(0, 0, 0, 0);
  return next;
}

const DATE_OPTIONS = (() => {
  const dates: Date[] = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 30); // allow 30 days back
  for (let i = 0; i < 91; i++) {       // 30 past + today + 60 future
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    dates.push(d);
  }
  return dates;
})();

export default function AddToPracticeScreen() {
  const { libraryId } = useLocalSearchParams<{ libraryId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { libraryRituals, addToPractice, categoryColors, categories } = useApp();
  const { showAlert } = useAlert();

  const libRitual = libraryRituals.find(r => r.id === libraryId);

  const [schedule, setSchedule] = useState<LibraryRitual['schedule']>(
    libRitual?.schedule || 'as_needed'
  );
  const [scheduledDate, setScheduledDate] = useState<Date | null>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  });
  const [consecutiveDays, setConsecutiveDays] = useState(1);
  const [moonPhaseSelection, setMoonPhaseSelection] = useState<number | null>(
    libRitual?.schedule === 'moon_phase' && libRitual?.scheduleDetail != null
      ? parseInt(libRitual.scheduleDetail)
      : null
  );
  const [tangibleOutcome, setTangibleOutcome] = useState(libRitual?.tangibleOutcome || '');
  const [castIntention, setCastIntention] = useState(libRitual?.intention || '');

  const todayDateString = useMemo(() => new Date().toDateString(), []);

  // Determine if moon phase schedule is selected (must be before useEffect)
  const isMoonPhase = schedule === 'moon_phase';

  // Initialize moon phase date if applicable
  useEffect(() => {
    if (isMoonPhase && moonPhaseSelection !== null && !scheduledDate) {
      setScheduledDate(getNextMoonPhaseDate(moonPhaseSelection));
    }
  }, []);

  const canSave =
    scheduledDate !== null &&
    (!isMoonPhase || moonPhaseSelection !== null);

  const handleSave = () => {
    if (!canSave || !libraryId) return;
    const askLines = tangibleOutcome.split('\n').map(a => a.trim()).filter(Boolean);
    addToPractice(libraryId, {
      scheduledDate: scheduledDate!.toISOString(),
      schedule,
      scheduleDetail: isMoonPhase && moonPhaseSelection !== null ? String(moonPhaseSelection) : undefined,
      consecutiveDays: consecutiveDays > 1 ? consecutiveDays : undefined,
      tangibleOutcome: askLines[0] || '',
      extraAsks: askLines.length > 1 ? askLines.slice(1) : undefined,
      intention: castIntention.trim(),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showAlert('Added to Practice!', `${libRitual?.name || 'Ritual'} has been scheduled.`);
    router.back();
  };

  if (!libRitual) {
    return (
      <GradientScreen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sans, color: theme.textSecondary, fontSize: 16 }}>Ritual not found</Text>
          <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
            <Text style={{ fontFamily: F.sansSemi, color: theme.primary }}>Go back</Text>
          </Pressable>
        </View>
      </GradientScreen>
    );
  }

  // Handle both legacy (category) and new (categories) formats
  const categoryIds = libRitual.categories && libRitual.categories.length > 0 ? libRitual.categories : (libRitual.category ? [libRitual.category] : []);
  const primaryCategoryId = categoryIds[0];
  const catObj = resolveCategory(primaryCategoryId, categories);
  const catColor = resolveCategoryColor(primaryCategoryId, categoryColors, categories);

  return (
    <GradientScreen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <MaterialIcons name="close" size={24} color={theme.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Add to Practice</Text>
        <Pressable onPress={handleSave} style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]} disabled={!canSave}>
          <Text style={[styles.saveBtnText, !canSave && styles.saveBtnTextDisabled]}>Schedule</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Ritual info */}
          <View style={styles.ritualCard}>
            <View style={styles.ritualCardHeader}>
              <MaterialIcons
                name={(catObj?.icon || 'auto-awesome') as keyof typeof MaterialIcons.glyphMap}
                size={26}
                color={catColor}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.ritualName}>{libRitual.name}</Text>
                {catObj && (
                  <View style={[styles.categoryBadge, { backgroundColor: catColor + '20' }]}>
                    <Text style={[styles.categoryBadgeText, { color: catColor }]}>{catObj.name}</Text>
                  </View>
                )}
              </View>
            </View>
            {libRitual.intention ? (
              <Text style={styles.ritualIntention} numberOfLines={2}>"{libRitual.intention}"</Text>
            ) : null}
            {libRitual.imageUrl ? (
              <View style={styles.ritualImageContainer}>
                <ImageDisplay imageUri={libRitual.imageUrl} size={100} />
              </View>
            ) : null}
          </View>

          {/* This casting's intention — the template holds none of its own */}
          <Text style={styles.label}>Intention for this casting</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={castIntention}
            onChangeText={setCastIntention}
            placeholder="Why are you casting it this time?"
            placeholderTextColor={theme.textMuted}
            multiline
            textAlignVertical="top"
          />

          {/* Tangible outcomes — one tracked ask per row */}
          <Text style={styles.label}>What does success look like?</Text>
          <StepsEditor
            value={tangibleOutcome}
            onChange={setTangibleOutcome}
            placeholder="e.g. Receive $5,000 within 30 days"
            addLabel="Add another outcome"
            rowPlaceholder={(i) => `Outcome ${i + 1}`}
          />
          <Text style={styles.hint}>Be specific. Each outcome is tracked as its own ask in Results.</Text>

          {/* Schedule */}
          <Text style={styles.label}>Schedule</Text>
          <View style={styles.scheduleGrid}>
            {scheduleOptions.map(opt => (
              <Pressable
                key={opt.id}
                style={[styles.scheduleOption, schedule === opt.id && styles.scheduleOptionActive]}
                onPress={() => {
                  setSchedule(opt.id);
                  // Keep a date so the calendar stays on screen; moon phase
                  // computes its own date from the chosen phase.
                  setScheduledDate(opt.id === 'moon_phase' ? null : new Date());
                  setMoonPhaseSelection(null);
                  Haptics.selectionAsync();
                }}
              >
                <MaterialIcons
                  name={opt.icon as keyof typeof MaterialIcons.glyphMap}
                  size={18}
                  color={schedule === opt.id ? theme.primary : theme.textMuted}
                />
                <Text style={[styles.scheduleOptionText, schedule === opt.id && styles.scheduleOptionTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Consecutive Days — all schedule types */}
          <Text style={styles.label}>Consecutive Days</Text>
          <View style={styles.consecutiveRow}>
            <Pressable
              style={styles.consecutiveBtn}
              onPress={() => { setConsecutiveDays(d => Math.max(1, d - 1)); Haptics.selectionAsync(); }}
            >
              <MaterialIcons name="remove" size={20} color={theme.textPrimary} />
            </Pressable>
            <Text style={styles.consecutiveValue}>{consecutiveDays}</Text>
            <Pressable
              style={styles.consecutiveBtn}
              onPress={() => { setConsecutiveDays(d => d + 1); Haptics.selectionAsync(); }}
            >
              <MaterialIcons name="add" size={20} color={theme.textPrimary} />
            </Pressable>
            <Text style={styles.consecutiveLabel}>
              {consecutiveDays === 1 ? 'day' : 'days in a row'}
            </Text>
          </View>
          {consecutiveDays > 1 && (
            <Text style={styles.hint}>
              Creates {consecutiveDays} entries starting from your chosen date
            </Text>
          )}

          {/* Moon Phase Picker */}
          {isMoonPhase && (
            <>
              <Text style={styles.label}>Moon Phase *</Text>
              <View style={styles.moonPhaseGrid}>
                {MOON_PHASES.map(phase => {
                  const isSelected = moonPhaseSelection === phase.index;
                  return (
                    <Pressable
                      key={phase.index}
                      style={[styles.moonPhaseOption, isSelected && styles.moonPhaseOptionActive]}
                      onPress={() => {
                        setMoonPhaseSelection(phase.index);
                        setScheduledDate(getNextMoonPhaseDate(phase.index));
                        Haptics.selectionAsync();
                      }}
                    >
                      <Moon size={22} phaseIndex={phase.index} />
                      <Text style={[styles.moonPhaseName, isSelected && styles.moonPhaseNameActive]}>
                        {phase.name}
                      </Text>
                      <Text style={styles.moonPhaseEnergy} numberOfLines={1}>
                        {phase.energy}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {scheduledDate && moonPhaseSelection !== null && (
                <Text style={[styles.hint, { color: theme.primary }]}>
                  Next {MOON_PHASES[moonPhaseSelection].name}: {formatDateWithLongDay(scheduledDate)}
                </Text>
              )}
            </>
          )}

          {/* Calendar picker — hidden for moon_phase */}
          {!isMoonPhase && (
            <>
              <Text style={styles.label}>Start Date *</Text>
              {(
                <SimpleCalendarPicker
                  selectedDate={scheduledDate ?? new Date()}
                  onSelectDate={(d) => {
                    setScheduledDate(d);
                    Haptics.selectionAsync();
                  }}
                  minDate={(() => {
                    const min = new Date();
                    min.setDate(min.getDate() - 30);
                    return min;
                  })()}
                  maxDate={(() => {
                    const max = new Date();
                    max.setDate(max.getDate() + 60);
                    return max;
                  })()}
                />
              )}
              {!scheduledDate ? (
                <Text style={styles.hint}>Pick a start date</Text>
              ) : (
                <Text style={[styles.hint, { color: theme.primary }]}>
                  Scheduled for {formatDateWithLongDay(scheduledDate)}
                </Text>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </GradientScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border },
  closeBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 12, letterSpacing: 2.2, color: '#A898BE', textTransform: 'uppercase' as const },
  saveBtn: { backgroundColor: '#D9C2E8', borderRadius: 999, paddingHorizontal: 18, height: 40, justifyContent: 'center', alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: '#1A0D33' },
  saveBtnTextDisabled: { color: '#1A0D33' },

  ritualCard: { backgroundColor: theme.surface, borderRadius: 14, padding: 16, marginTop: 20, borderWidth: 1, borderColor: theme.primary + '20' },
  ritualCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ritualName: { fontFamily: F.sansSemi, fontSize: 17, color: theme.textPrimary, marginBottom: 4 },
  categoryBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  categoryBadgeText: { fontFamily: F.sansSemi, fontSize: 11 },
  ritualIntention: { fontFamily: F.displayItalic, fontSize: 15, color: theme.textSecondary, marginTop: 10, lineHeight: 20 },
  ritualImageContainer: { alignItems: 'center', marginTop: 14 },

  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', textTransform: 'uppercase' as const, marginTop: 24, marginBottom: 10 },
  input: { fontFamily: F.sans, backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 14, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border },
  textArea: { minHeight: 90, paddingTop: 14, lineHeight: 22 },
  hint: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, marginTop: 6 },

  scheduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scheduleOption: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border },
  scheduleOptionActive: { backgroundColor: theme.primary + '15', borderColor: theme.primary },
  scheduleOptionText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textMuted },
  scheduleOptionTextActive: { color: theme.primary },

  consecutiveRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  consecutiveBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  consecutiveValue: { fontFamily: F.display, fontSize: 26, color: theme.textPrimary, minWidth: 32, textAlign: 'center' },
  consecutiveLabel: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary },

  moonPhaseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moonPhaseOption: { width: '48%', padding: 12, borderRadius: theme.radius.md, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border, alignItems: 'center', gap: 4 },
  moonPhaseOptionActive: { backgroundColor: theme.primary + '18', borderColor: theme.primary },
  moonPhaseEmoji: { fontFamily: F.sans, fontSize: 28 },
  moonPhaseName: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textPrimary, textAlign: 'center' },
  moonPhaseNameActive: { color: theme.primary },
  moonPhaseEnergy: { fontFamily: F.sans, fontSize: 10, color: theme.textMuted, textAlign: 'center' },
});
