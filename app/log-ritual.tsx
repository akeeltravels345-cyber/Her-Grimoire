import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet,
  KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, getCurrentMoonPhase } from '../constants/theme';
import { getTodayPlanet } from '../constants/planetaryData';
import { getCurrentPlanetaryHour } from '../services/planetaryHours';
import { useApp } from '../contexts/AppContext';
import { useToast } from '../contexts/ToastContext';
import { useAlert } from '@/template';
import StarField from '../components/StarField';
import { LoadingSpinner } from '../components/LoadingSpinner';
import ImageField from '../components/ImageField';
import { useForm } from '../hooks/useForm';
import { validateJournalForm } from '../utils/validationHelpers';
import { formatFullDateWithDay, formatDateWithShortDay, formatDateWithDayAndYear } from '../utils/dateHelpers';
import SimpleDatePicker from '../components/SimpleDatePicker';
import { F, C, Moon, Ornament } from '../components/rd';
import { kit, TopBar, CircleBtn, Chip, PrimaryBtn, DashedBtn, Candle, Quill, nightOf, shortDate, phaseName, dayPlanet, WEEKDAYS } from '../components/rd/kit';
import PlanetVisual from '../components/PlanetVisual';

export default function LogRitualScreen() {
  const { ritualId, mode, returnTo } = useLocalSearchParams<{ ritualId: string; mode?: string; returnTo?: string }>();
  const isReflectMode = mode === 'reflect';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { rituals, addJournalEntry, moods, addMood, deleteMood } = useApp();
  const { showAlert } = useAlert();
  const { showToast } = useToast();
  const ritual = rituals.find(r => r.id === ritualId);


  const todayDateString = useMemo(() => new Date().toDateString(), []);

  // Form state management
  const form = useForm({
    initialValues: {
      notes: '',
      completedDate: new Date(),
      selectedMoods: [] as string[],
      imageUrl: undefined as string | undefined,
    },
    validate: (values) => {
      const errors = validateJournalForm({
        reflection: values.notes,
        moods: values.selectedMoods,
      });
      return errors.map(e => ({
        ...e,
        field: e.field === 'moods' ? 'selectedMoods' : e.field
      }));
    },
    onSubmit: async (values) => {
      // Will be overridden by handleSaveEntry
      await new Promise(resolve => setTimeout(resolve, 100));
    },
  });

  const [showCompletedDatePicker, setShowCompletedDatePicker] = useState(false);
  const [isAddingMood, setIsAddingMood] = useState(false);
  const [newMoodText, setNewMoodText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const moonPhase = getCurrentMoonPhase();
  const todayPlanet = getTodayPlanet();
  const currentHour = getCurrentPlanetaryHour();

  const canSave = form.values.selectedMoods.length > 0 && !form.isSubmitting;
  // The sky for the night being logged (the hour only when it is tonight).
  const isSameDayAsToday = form.values.completedDate.toDateString() === todayDateString;
  const stampPlanet = dayPlanet(form.values.completedDate);
  const stampHour = isSameDayAsToday ? currentHour : null;

  const handleSaveEntry = async () => {
    // Validate form before attempting to save
    if (form.hasErrors()) {
      const firstError = form.errors[0];
      showToast(firstError.message, 'error', { duration: 4000 });
      return;
    }

    if (!form.values.selectedMoods.length) {
      showToast('Please select at least one mood that describes how you felt', 'error', { duration: 4000 });
      return;
    }

    if (!ritualId || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const cosmicParts: string[] = [phaseName(nightOf(form.values.completedDate)), `Day of ${stampPlanet.name}`];
      if (stampHour) cosmicParts.push(`${stampHour.planet.name} hour`);
      addJournalEntry(
        ritualId,
        { date: form.values.completedDate.toISOString(), notes: form.values.notes.trim(), moods: form.values.selectedMoods, cosmicContext: cosmicParts.join(' · '), imageUrl: form.values.imageUrl },
        { markComplete: !isReflectMode }
      );

      const successMessage = isReflectMode ? 'Reflection saved!' : `"${ritual.name}" logged!`;
      showToast(successMessage, 'success');

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Navigate based on where user came from
      if (returnTo) {
        router.replace(returnTo as any);
      } else {
        router.back();
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to save. Please try again.';
      showToast(errorMessage, 'error', { duration: 4000 });
      console.error('[handleSaveEntry] Error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!ritual) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <SafeAreaView edges={['top']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sans, color: theme.textSecondary, fontSize: 16 }}>Ritual not found</Text>
          <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
            <Text style={{ fontFamily: F.sansSemi, color: theme.primary }}>Go back</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={[theme.primary + '20', theme.primary + '08', 'transparent']}
        locations={[0, 0.4, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 280 }}
        pointerEvents="none"
      />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <StarField starCount={40} showShootingStar={false} />
      <TopBar
        left={<CircleBtn icon="close" onPress={() => router.back()} label="Close" />}
        title={isReflectMode ? 'Add reflection' : 'Log ritual'}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={lg.hero}>
            {isReflectMode ? <Quill size={34} color={C.gold} /> : <Candle size={44} />}
            <Text style={lg.name}>{ritual.name.replace(/\s*— Day \d+ of \d+/, '')}</Text>
            {ritual.intention ? <Text style={lg.intent}>{ritual.intention}</Text> : null}
          </View>

          <View style={lg.pills}>
            <View style={lg.pill}><PlanetVisual planetKey={stampPlanet.key} size={15} showGlow={false} /><Text style={lg.pillText}>Day of {stampPlanet.name}</Text></View>
            {stampHour ? <View style={lg.pill}><PlanetVisual planetKey={stampHour.planet.key} size={15} showGlow={false} /><Text style={lg.pillText}>{stampHour.planet.name} hour</Text></View> : null}
            <View style={lg.pill}><Moon size={16} date={nightOf(form.values.completedDate)} /><Text style={lg.pillText}>{phaseName(nightOf(form.values.completedDate))}</Text></View>
          </View>
          <Pressable style={lg.dateRow} onPress={() => setShowCompletedDatePicker(true)}>
            <Text style={lg.dateHint}>The sky is stamped onto this entry · </Text>
            <Text style={[lg.dateHint, { color: C.gold }]}>{isSameDayAsToday ? 'Today' : WEEKDAYS[form.values.completedDate.getDay()].slice(0, 3)}, {shortDate(form.values.completedDate)} ▾</Text>
          </Pressable>

          <Ornament label="How did it feel?" style={lg.orn} />
          {form.getFieldError('moods') ? <Text style={lg.err}>{form.getFieldError('moods')}</Text> : null}
          <View style={lg.wrap}>
            {moods.map(m => {
              const on = form.values.selectedMoods.includes(m);
              return (
                <Chip key={m} label={m} on={on}
                  onPress={() => {
                    if (on) form.setFieldValue('selectedMoods', form.values.selectedMoods.filter(x => x !== m));
                    else form.setFieldValue('selectedMoods', [...form.values.selectedMoods, m]);
                    Haptics.selectionAsync();
                  }}
                  onLongPress={() => showAlert('Remove this mood?', `"${m}" will no longer be offered.`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => { deleteMood(m); if (on) form.setFieldValue('selectedMoods', form.values.selectedMoods.filter(x => x !== m)); } },
                  ])}
                />
              );
            })}
            {isAddingMood ? (
              <View style={lg.addMood}>
                <TextInput style={lg.addMoodInput} value={newMoodText} onChangeText={setNewMoodText} placeholder="New mood…" placeholderTextColor={C.placeholder} autoFocus returnKeyType="done"
                  onSubmitEditing={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} />
                <Pressable onPress={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} hitSlop={8}><MaterialIcons name="check" size={18} color={C.done} /></Pressable>
                <Pressable onPress={() => { setIsAddingMood(false); setNewMoodText(''); }} hitSlop={8}><MaterialIcons name="close" size={18} color={C.textMuted} /></Pressable>
              </View>
            ) : (
              <Chip dashed label="+ New mood" onPress={() => { setIsAddingMood(true); Haptics.selectionAsync(); }} />
            )}
          </View>

          <Ornament label="What happened?" style={lg.orn} />
          <TextInput style={[kit.input, { minHeight: 170 }]} value={form.values.notes} onChangeText={form.handleChange('notes')}
            placeholder="Describe your experience… what did you notice? How did the energy feel?" placeholderTextColor={C.placeholder} multiline textAlignVertical="top" />

          <View style={{ marginTop: 18 }}>
            <ImageField
              imageUrl={form.values.imageUrl}
              onImageChange={(url) => form.setFieldValue('imageUrl', url)}
              fieldLabel="A photo"
              hint="Your altar, the candle, what remained"
              uploadLabel="+ Add a photo"
              showCameraOption={true}
              previewSize={200}
            />
          </View>
          {ritual.tangibleOutcome ? (
            <View style={{ flexDirection: 'row', marginTop: 12 }}>
              <DashedBtn label="✦ Log a sign" color={C.goldPale} onPress={() => router.push({ pathname: '/add-manifestation', params: { ritualId: ritual.id } })} />
            </View>
          ) : null}
        </ScrollView>
        <View style={[kit.footer, { paddingBottom: insets.bottom + 12 }]}>
          <PrimaryBtn
            label={form.isSubmitting || isSubmitting ? 'Sealing…' : isReflectMode ? 'Save reflection' : 'Seal this ritual'}
            icon={<MaterialIcons name="star-outline" size={18} color={C.ink} />}
            onPress={handleSaveEntry}
            disabled={!canSave || form.isSubmitting}
            style={{ flex: 1 }}
          />
        </View>
      </KeyboardAvoidingView>
      {/* Loading overlay */}
      {isSubmitting && (
        <Modal transparent={true} visible={isSubmitting} animationType="none">
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ backgroundColor: theme.backgroundSecondary, borderRadius: theme.radius.lg, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: theme.border }}>
              <LoadingSpinner size={52} color={theme.primary} />
              <Text style={{ fontFamily: F.sansSemi, marginTop: 20, fontSize: 16, color: theme.textPrimary }}>Logging ritual...</Text>
            </View>
          </View>
        </Modal>
      )}
      </SafeAreaView>

      {/* Date Picker Modal */}
      <Modal transparent visible={showCompletedDatePicker} animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#24123F', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32, paddingTop: 20, paddingHorizontal: 16, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={{ fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary }}>Select Date</Text>
              <Pressable onPress={() => setShowCompletedDatePicker(false)}>
                <MaterialIcons name="close" size={24} color={theme.textPrimary} />
              </Pressable>
            </View>
            <SimpleDatePicker
              selectedDate={form.values.completedDate}
              onSelectDate={(date) => {
                form.setFieldValue('completedDate', date);
                setShowCompletedDatePicker(false);
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: F.sansSemi, fontSize: 17, color: theme.textPrimary },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 8, backgroundColor: theme.primary, borderRadius: theme.radius.sm },
  saveBtnDisabled: { backgroundColor: theme.surfaceLight },
  saveBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: theme.background },
  saveBtnTextDisabled: { color: theme.textMuted },
  ritualInfo: { alignItems: 'center', paddingTop: 24, paddingBottom: 8 },
  ritualImage: { width: 80, height: 80, marginBottom: 16 },
  ritualName: { fontFamily: F.display, fontSize: 24, color: theme.textPrimary, textAlign: 'center', marginBottom: 4 },
  ritualDate: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary },
  completedDateField: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.surface, borderRadius: theme.radius.md,
    padding: 14, borderWidth: 1, borderColor: theme.primary + '30',
  },
  completedDateText: { fontFamily: F.sansSemi, flex: 1, fontSize: 15, color: theme.textPrimary },
  completedDateHint: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textSecondary, marginTop: 6, marginLeft: 4 },

  // Cosmic Context
  cosmicCard: { backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 14, marginTop: 16, borderWidth: 1, borderColor: theme.primary + '20', ...theme.shadows.card },
  cosmicRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  cosmicEmoji: { fontFamily: F.sans, fontSize: 20 },
  cosmicLabel: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textPrimary },
  cosmicSub: { fontFamily: F.sans, fontSize: 11, color: theme.textSecondary },
  cosmicDivider: { height: 1, backgroundColor: theme.border + '60', marginVertical: 6 },

  label: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textPrimary, marginTop: 24, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  errorText: { fontFamily: F.sansMedium, fontSize: 12, color: theme.error, marginTop: -6, marginBottom: 8, marginLeft: 4 },
  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moodChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border },
  moodChipActive: { backgroundColor: theme.primary + '20', borderColor: theme.primary },
  moodChipText: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textMuted },
  moodChipTextActive: { fontFamily: F.sansSemi, color: theme.primary },
  moodAddChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: theme.accent + '40', borderStyle: 'dashed', backgroundColor: theme.accent + '08' },
  moodAddChipText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.accent },
  moodAddInline: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.primary + '40' },
  moodAddInput: { fontFamily: F.sans, fontSize: 13, color: theme.textPrimary, minWidth: 80, padding: 0 },

  input: { fontFamily: F.sans, backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 14, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border },
  textArea: { minHeight: 120, paddingTop: 14, lineHeight: 22 },

  hint: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, marginTop: 4, marginLeft: 4, marginBottom: 8 },
  moodCheckmark: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

const lg = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 8, gap: 8 },
  name: { fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.textStrong, textAlign: 'center', marginTop: 10 },
  intent: { fontFamily: F.displayItalic, fontSize: 20, color: C.textSoft, textAlign: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 22 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(217,194,232,0.35)', backgroundColor: 'rgba(66,44,120,0.45)', paddingHorizontal: 13, paddingVertical: 7 },
  pillText: { fontFamily: F.sans, fontSize: 13.5, color: C.textStrong },
  dateRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 12 },
  dateHint: { fontFamily: F.sans, fontSize: 12.5, color: C.textMuted },
  orn: { marginTop: 30, marginBottom: 14 },
  err: { fontFamily: F.sans, fontSize: 12.5, color: C.rose, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addMood: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(217,194,232,0.5)', paddingHorizontal: 12, paddingVertical: 6 },
  addMoodInput: { fontFamily: F.sans, fontSize: 14, color: C.textStrong, minWidth: 90, padding: 0 },
});
