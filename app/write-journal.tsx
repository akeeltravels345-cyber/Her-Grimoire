import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet,
  KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme, getCurrentMoonPhase } from '../constants/theme';
import { getTodayPlanet } from '../constants/planetaryData';
import { getCurrentPlanetaryHour } from '../services/planetaryHours';
import { useApp } from '../contexts/AppContext';
import { useAlert } from '@/template';
import GradientScreen from '../components/GradientScreen';
import ImageField from '../components/ImageField';
import { F, C, Moon, Ornament } from '../components/rd';
import { TopBar, CircleBtn, Chip, Quill, nightOf, longDate, phaseName, dayPlanet } from '../components/rd/kit';

const SPIRITUAL_EMOJIS = [
  '🌀', '✨', '🔮', '💫', '🌊', '🔥', '🌿', '⚡',
  '🕯️', '🧿', '🌑', '☁️', '🗝️', '🪬', '🫧',
  '🌸', '🦋', '🐍', '🌹', '⭐',
];

const DEFAULT_TYPE_IDS = ['reflection', 'dream', 'encounter', 'insight'];

export default function WriteJournalScreen() {
  const { editId, type: typeParam } = useLocalSearchParams<{ editId?: string; type?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { standaloneEntries, addStandaloneEntry, updateStandaloneEntry, journalEntryTypes, addJournalEntryType, deleteJournalEntryType, moods, addMood, deleteMood } = useApp();
  const { showAlert } = useAlert();

  const editEntry = editId ? standaloneEntries.find(e => e.id === editId) : undefined;

  const moonPhase = getCurrentMoonPhase();
  const todayPlanet = getTodayPlanet();
  const currentHour = getCurrentPlanetaryHour();

  const [title, setTitle] = useState(editEntry?.title || '');
  const [notes, setNotes] = useState(editEntry?.notes || '');
  const [type, setType] = useState(editEntry?.type || typeParam || 'reflection');
  const [selectedMoods, setSelectedMoods] = useState<string[]>(editEntry?.moods && editEntry.moods.length ? editEntry.moods : editEntry?.mood ? [editEntry.mood] : []);
  const [tags, setTags] = useState(editEntry?.tags?.join(', ') || '');
  const [imageUrl, setImageUrl] = useState<string | undefined>(editEntry?.imageUrl);
  const [isAddingMood, setIsAddingMood] = useState(false);
  const [newMoodText, setNewMoodText] = useState('');
  const [showNewTypeModal, setShowNewTypeModal] = useState(false);
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeEmoji, setNewTypeEmoji] = useState('✨');

  const entryDate = editEntry ? new Date(editEntry.date) : new Date();
  const canSave = title.trim().length > 0 && notes.trim().length > 0 && selectedMoods.length > 0;

  const handleSave = () => {
    if (!canSave) return;
    const parsedTags = tags.trim() ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    if (editEntry) {
      updateStandaloneEntry(editEntry.id, {
        title: title.trim(),
        notes: notes.trim(),
        moods: selectedMoods,
        tags: parsedTags,
        type,
        imageUrl,
      });
    } else {
      addStandaloneEntry({
        date: new Date().toISOString(),
        title: title.trim(),
        notes: notes.trim(),
        moods: selectedMoods,
        tags: parsedTags,
        type,
        imageUrl,
      });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const handleCreateType = () => {
    if (!newTypeLabel.trim()) return;
    const id = newTypeLabel.toLowerCase().trim().replace(/\s+/g, '_');
    if (journalEntryTypes.some(t => t.id === id)) {
      showAlert('Duplicate', 'A type with this name already exists.');
      return;
    }
    addJournalEntryType({ id, label: newTypeLabel.trim(), icon: newTypeEmoji });
    setType(id);
    setNewTypeLabel('');
    setNewTypeEmoji('✨');
    setShowNewTypeModal(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleLongPressType = (typeId: string) => {
    if (DEFAULT_TYPE_IDS.includes(typeId)) return;
    const typeObj = journalEntryTypes.find(t => t.id === typeId);
    showAlert('Delete Type?', `Remove "${typeObj?.label || typeId}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteJournalEntryType(typeId); if (type === typeId) setType('reflection'); } },
    ]);
  };

  const cosmicStr = [
    `${moonPhase.icon} ${moonPhase.name}`,
    `${todayPlanet.emoji} Day of ${todayPlanet.name}`,
    currentHour ? `${currentHour.planet.emoji} Hour of ${currentHour.planet.name}` : null,
  ].filter(Boolean).join('  ·  ');

  return (
    <GradientScreen>
      <TopBar
        left={<CircleBtn icon="close" onPress={() => router.back()} label="Close" />}
        title={editEntry ? 'Edit entry' : 'New entry'}
        right={<Pressable onPress={handleSave} disabled={!canSave} style={[wj.save, !canSave ? { opacity: 0.4 } : null]}><Text style={wj.saveText}>{editEntry ? 'Update' : 'Save'}</Text></Pressable>}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom + 200, 300) }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={wj.dateRow}>
            <Moon size={38} date={nightOf(entryDate)} />
            <View style={{ flex: 1 }}>
              <Text style={wj.date}>{longDate(entryDate)}</Text>
              <Text style={wj.sky}>{phaseName(nightOf(entryDate))} · {dayPlanet(entryDate).name}{!editEntry && currentHour ? ` · ${currentHour.planet.name} hour` : ''}{!editEntry ? ` · ${entryDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}</Text>
            </View>
          </View>

          <View style={wj.wrap}>
            {journalEntryTypes.map(et => (
              <Chip key={et.id} label={et.label} on={type === et.id} color={C.gold}
                icon={TYPE_ICON[et.id] ?? <Text style={{ fontSize: 14 }}>{et.icon}</Text>}
                onPress={() => { setType(et.id); Haptics.selectionAsync(); }}
                onLongPress={() => handleLongPressType(et.id)} />
            ))}
            <Chip dashed label="+ New type" onPress={() => setShowNewTypeModal(true)} />
          </View>

          <TextInput style={wj.title} value={title} onChangeText={setTitle} placeholder="Give it a title…" placeholderTextColor={C.placeholder} returnKeyType="next" />
          <View style={wj.lined}>
            <TextInput style={wj.notes} value={notes} onChangeText={setNotes} placeholder="Write your thoughts, dreams, observations, insights…" placeholderTextColor={C.placeholder} multiline textAlignVertical="top" />
            <View style={{ position: 'absolute', right: 4, bottom: 10 }} pointerEvents="none"><Quill size={26} color="rgba(227,201,138,0.55)" /></View>
          </View>

          <Ornament label="How do you feel?" style={wj.orn} />
          <View style={wj.wrap}>
            {moods.map(m => {
              const on = selectedMoods.includes(m);
              return (
                <Chip key={m} label={m} on={on}
                  onPress={() => { setSelectedMoods(on ? selectedMoods.filter(x => x !== m) : [...selectedMoods, m]); Haptics.selectionAsync(); }}
                  onLongPress={() => showAlert('Remove this mood?', `"${m}" will no longer be offered.`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => { deleteMood(m); setSelectedMoods(selectedMoods.filter(x => x !== m)); } },
                  ])} />
              );
            })}
            {isAddingMood ? (
              <View style={wj.addMood}>
                <TextInput style={wj.addMoodInput} value={newMoodText} onChangeText={setNewMoodText} placeholder="New mood…" placeholderTextColor={C.placeholder} autoFocus returnKeyType="done"
                  onSubmitEditing={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} />
                <Pressable onPress={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} hitSlop={8}><MaterialIcons name="check" size={18} color={C.done} /></Pressable>
                <Pressable onPress={() => { setIsAddingMood(false); setNewMoodText(''); }} hitSlop={8}><MaterialIcons name="close" size={18} color={C.textMuted} /></Pressable>
              </View>
            ) : <Chip dashed label="+ New mood" onPress={() => { setIsAddingMood(true); Haptics.selectionAsync(); }} />}
          </View>

          <Text style={wj.label}>TAGS</Text>
          <TextInput style={wj.tags} value={tags} onChangeText={setTags} placeholder="moon, dream, breakthrough…" placeholderTextColor={C.placeholder} autoCapitalize="none" />

          <View style={{ marginTop: 22 }}>
            <ImageField imageUrl={imageUrl} onImageChange={setImageUrl} fieldLabel="A photo" hint="Optional — a sketch, a sky, a sign" uploadLabel="+ Add a photo" showCameraOption={true} previewSize={200} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* New Type Modal */}
      <Modal visible={showNewTypeModal} transparent animationType="fade" onRequestClose={() => setShowNewTypeModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowNewTypeModal(false)}>
          <Pressable style={styles.modalContent} onPress={() => {}}>
            <Text style={styles.modalTitle}>Create New Type</Text>
            <Text style={styles.modalLabel}>LABEL</Text>
            <TextInput
              style={styles.modalInput}
              value={newTypeLabel}
              onChangeText={setNewTypeLabel}
              placeholder="e.g. Channelling"
              placeholderTextColor={theme.textMuted}
              autoFocus
            />
            <Text style={styles.modalLabel}>ICON</Text>
            <View style={styles.emojiGrid}>
              {SPIRITUAL_EMOJIS.map(emoji => (
                <Pressable
                  key={emoji}
                  style={[styles.emojiBtn, newTypeEmoji === emoji && styles.emojiBtnActive]}
                  onPress={() => { setNewTypeEmoji(emoji); Haptics.selectionAsync(); }}
                >
                  <Text style={{ fontFamily: F.sans, fontSize: 20 }}>{emoji}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <Pressable style={styles.modalCancelBtn} onPress={() => { setShowNewTypeModal(false); setNewTypeLabel(''); setNewTypeEmoji('✨'); }}>
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.modalCreateBtn, !newTypeLabel.trim() && { opacity: 0.4 }]} onPress={handleCreateType} disabled={!newTypeLabel.trim()}>
                <Text style={styles.modalCreateBtnText}>Create</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </GradientScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, letterSpacing: 0.3 },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 8, backgroundColor: theme.primary, borderRadius: theme.radius.sm },
  saveBtnDisabled: { backgroundColor: theme.surfaceLight },
  saveBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: theme.background },

  cosmicPill: {
    backgroundColor: theme.primary + '25', borderWidth: 1.5, borderColor: theme.primary + '50',
    borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, marginTop: 20, marginBottom: 24,
    alignSelf: 'center', ...theme.shadows.card,
  },
  cosmicPillText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textSecondary, letterSpacing: 0.3 },

  typeSection: { marginTop: 20, marginBottom: 8 },
  typeRow: { gap: 10, paddingVertical: 6 },
  typeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
    backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  typeChipActive: { backgroundColor: theme.primary + '20', borderColor: theme.primary, borderWidth: 2 },
  typeChipText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textMuted },
  typeChipTextActive: { fontFamily: F.sansSemi, color: theme.primary },
  newTypeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
    borderWidth: 2, borderColor: theme.accent + '50', borderStyle: 'dashed',
    backgroundColor: theme.accent + '12',
  },
  newTypeBtnText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.accent },

  titleInput: {
    fontSize: 32, color: theme.textPrimary,
    fontFamily: F.display, marginTop: 24, marginBottom: 16,
    borderBottomWidth: 2, borderBottomColor: theme.primary + '40', paddingBottom: 12,
    textShadowColor: theme.primary + '20',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  notesInput: {
    fontSize: 16, color: theme.textPrimary, lineHeight: 28,
    fontFamily: theme.fonts.serif, minHeight: 240,
    backgroundColor: theme.surface, borderRadius: 20,
    padding: 20, borderWidth: 1.5, borderColor: theme.primary + '30',
    marginBottom: 28,
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },

  fieldLabel: {
    fontFamily: F.sansSemi,
    fontSize: 11, color: theme.primary + '70',
    letterSpacing: 1.5, marginBottom: 12, marginTop: 4,
    textTransform: 'uppercase',
  },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 28 },
  moodChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  moodChipActive: { backgroundColor: theme.primary + '22', borderColor: theme.primary, borderWidth: 2 },
  moodChipText: { fontFamily: F.sansMedium, fontSize: 12, color: theme.textMuted },
  moodChipTextActive: { fontFamily: F.sansSemi, color: theme.primary },
  moodCheckmark: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  moodAddChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 2, borderColor: theme.accent + '50', borderStyle: 'dashed', backgroundColor: theme.accent + '12',
  },
  moodAddChipText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.accent },
  moodAddInline: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.primary + '50',
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  moodAddInput: { fontFamily: F.sans, fontSize: 12, color: theme.textPrimary, minWidth: 80, padding: 0 },

  tagsInput: {
    backgroundColor: theme.surface, borderRadius: 16,
    padding: 16, fontSize: 14, color: theme.textPrimary,
    borderWidth: 1.5, borderColor: theme.primary + '25',
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { backgroundColor: '#231248', borderRadius: theme.radius.lg, padding: 24, width: '100%', maxWidth: 380, ...theme.shadows.elevated },
  modalTitle: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, marginBottom: 16 },
  modalLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, letterSpacing: 1, marginBottom: 8, textTransform: 'uppercase' as const },
  modalInput: { fontFamily: F.sans, backgroundColor: theme.background, borderRadius: theme.radius.sm, padding: 12, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border, marginBottom: 16 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 20 },
  emojiBtn: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surfaceLight, borderWidth: 1.5, borderColor: 'transparent' },
  emojiBtnActive: { backgroundColor: theme.primary + '18', borderColor: theme.primary },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: { flex: 1, paddingVertical: 13, borderRadius: theme.radius.md, backgroundColor: theme.surfaceLight, alignItems: 'center', borderWidth: 1, borderColor: theme.border },
  modalCancelBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textSecondary },
  modalCreateBtn: { flex: 1, paddingVertical: 13, borderRadius: theme.radius.md, backgroundColor: theme.primary, alignItems: 'center' },
  modalCreateBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.background },
});

const TYPE_ICON: Record<string, React.ReactNode> = {
  reflection: <Quill size={14} color={C.lavender} />,
  dream: <MaterialIcons name="nightlight-round" size={14} color={C.lavender} />,
  encounter: <MaterialIcons name="visibility" size={14} color={C.lavender} />,
  insight: <MaterialIcons name="star-outline" size={15} color={C.lavender} />,
};

const wj = StyleSheet.create({
  save: { backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 20, height: 40, justifyContent: 'center' },
  saveText: { fontFamily: F.sansSemi, fontSize: 14, color: C.ink },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6, marginBottom: 20 },
  date: { fontFamily: F.display, fontSize: 25, color: C.textStrong },
  sky: { fontFamily: F.sans, fontSize: 12.5, color: C.textSoft, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  title: { fontFamily: F.display, fontSize: 34, color: C.textStrong, marginTop: 26, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.hair },
  lined: { minHeight: 260, marginTop: 4 },
  notes: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 34, color: C.textStrong, minHeight: 260, paddingTop: 10 },
  orn: { marginTop: 26, marginBottom: 14 },
  addMood: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(217,194,232,0.5)', paddingHorizontal: 12, paddingVertical: 6 },
  addMoodInput: { fontFamily: F.sans, fontSize: 14, color: C.textStrong, minWidth: 90, padding: 0 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: C.cap, marginTop: 26, marginBottom: 10 },
  tags: { fontFamily: F.displayItalic, fontSize: 17, color: C.textStrong, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 13, backgroundColor: 'rgba(30,15,60,0.45)' },
});
