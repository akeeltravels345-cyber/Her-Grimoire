import React, { useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { TopBar, CircleBtn, Chip, Quill, Candle, nightOf, longDate } from '../components/rd/kit';
import { pinned, HEADER_BG, HeaderFade, FieldLabel, skyParts } from '../components/journal/shared';

// A new entry in progress is kept on this device until it is saved or discarded.
const DRAFT_KEY = 'grimoire_journal_draft';
const MOODS_SHOWN = 6;

const SPIRITUAL_EMOJIS = [
  '🌀', '✨', '🔮', '💫', '🌊', '🔥', '🌿', '⚡',
  '🕯️', '🧿', '🌑', '☁️', '🗝️', '🪬', '🫧',
  '🌸', '🦋', '🐍', '🌹', '⭐',
];

const DEFAULT_TYPE_IDS = ['reflection', 'dream', 'encounter', 'insight'];

export default function WriteJournalScreen() {
  const { editId, type: typeParam, prompt: promptParam } = useLocalSearchParams<{ editId?: string; type?: string; prompt?: string }>();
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

  const [prompt, setPrompt] = useState<string>(typeof promptParam === 'string' ? promptParam : '');
  const [focus, setFocus] = useState<'title' | 'notes' | 'tags' | null>(null);
  const [showAllMoods, setShowAllMoods] = useState(false);
  const [draftState, setDraftState] = useState<'idle' | 'restored' | 'saved'>('idle');
  const draftReady = useRef(false);

  const entryDate = editEntry ? new Date(editEntry.date) : new Date();
  const missing = [
    title.trim().length === 0 ? 'a title' : null,
    notes.trim().length === 0 ? 'your words' : null,
    selectedMoods.length === 0 ? 'one mood' : null,
  ].filter(Boolean) as string[];
  const canSave = missing.length === 0;

  // Restore an unfinished new entry, then keep it saved as the user writes.
  useEffect(() => {
    if (editEntry) { draftReady.current = true; return; }
    let alive = true;
    AsyncStorage.getItem(DRAFT_KEY).then(raw => {
      if (!alive) return;
      try {
        const d = raw ? JSON.parse(raw) : null;
        // A whisper tap opens a fresh page for that question; otherwise pick up where they left off.
        if (d && (d.title || d.notes) && (!promptParam || d.prompt === promptParam)) {
          setTitle(d.title || ''); setNotes(d.notes || '');
          if (d.type && !typeParam) setType(d.type);
          if (Array.isArray(d.moods)) setSelectedMoods(d.moods);
          if (d.tags) setTags(d.tags);
          if (d.prompt && !promptParam) setPrompt(d.prompt);
          setDraftState('restored');
        }
      } catch {}
      draftReady.current = true;
    }).catch(() => { draftReady.current = true; });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (editEntry || !draftReady.current) return;
    const t = setTimeout(() => {
      if (!title.trim() && !notes.trim()) { AsyncStorage.removeItem(DRAFT_KEY).catch(() => {}); return; }
      AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({ title, notes, type, moods: selectedMoods, tags, prompt }))
        .then(() => setDraftState(s => (s === 'restored' ? s : 'saved'))).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [title, notes, type, selectedMoods, tags, prompt]);

  const discardDraft = () => {
    AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
    setTitle(''); setNotes(''); setSelectedMoods([]); setTags(''); setDraftState('idle');
  };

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
        prompt: prompt || undefined,
      });
    }
    if (!editEntry) AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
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

  const sky = [
    ...skyParts(entryDate),
    !editEntry && currentHour ? `${currentHour.planet.name} hour` : null,
    !editEntry ? entryDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null,
  ].filter(Boolean).join('  ·  ');
  const visibleMoods = showAllMoods ? moods : moods.filter((m, i) => i < MOODS_SHOWN || selectedMoods.includes(m));
  const hiddenMoods = moods.length - visibleMoods.length;

  return (
    <GradientScreen>
      <TopBar
        style={{ backgroundColor: HEADER_BG, zIndex: 5 }}
        left={<CircleBtn icon="close" onPress={() => router.back()} label="Close" />}
        title={editEntry ? 'Edit entry' : 'New entry'}
        right={
          <Pressable onPress={handleSave} disabled={!canSave} accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            accessibilityLabel={canSave ? (editEntry ? 'Update entry' : 'Save entry') : `Save, still needs ${missing.join(', ')}`}
            style={[wj.save, !canSave ? wj.saveOff : null]}>
            <Text style={[wj.saveText, !canSave ? wj.saveTextOff : null]}>{editEntry ? 'Update' : 'Save'}</Text>
          </Pressable>
        }
      />
      <View style={[wj.status, pinned]} accessibilityLiveRegion="polite">
        <MaterialIcons name={canSave ? 'check-circle-outline' : 'info-outline'} size={14} color={canSave ? C.done : C.goldDeep} />
        <Text style={[wj.statusText, canSave ? { color: C.done } : null]} numberOfLines={1}>
          {canSave ? 'Ready to save' : `To save, add ${missing.join(', ')}`}
        </Text>
        {!editEntry && draftState !== 'idle' ? (
          <>
            <Text style={wj.statusDraft} numberOfLines={1}>{draftState === 'restored' ? 'Draft restored' : 'Draft kept on this device'}</Text>
            <Pressable onPress={discardDraft} hitSlop={8} accessibilityRole="button" accessibilityLabel="Discard this draft"><Text style={wj.statusLink}>Discard</Text></Pressable>
          </>
        ) : null}
      </View>
      <HeaderFade />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={wj.scrim} pointerEvents="none" />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: Math.max(insets.bottom + 120, 160) }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={wj.dateRow}>
            <Moon size={34} date={nightOf(entryDate)} />
            <View style={{ flex: 1 }}>
              <Text style={wj.date}>{longDate(entryDate)}</Text>
              <Text style={wj.sky}>{sky}</Text>
            </View>
          </View>

          {prompt ? (
            <View style={wj.prompt}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Quill size={13} color={C.gold} />
                <Text style={wj.promptCap}>TONIGHT'S WHISPER</Text>
              </View>
              <Text style={wj.promptQ}>{prompt}</Text>
            </View>
          ) : null}

          <FieldLabel style={{ marginTop: prompt ? 20 : 4 }}>Type</FieldLabel>
          <View style={wj.wrap}>
            {journalEntryTypes.map(et => (
              <Chip key={et.id} label={et.label} on={type === et.id} color={C.gold}
                icon={TYPE_ICON[et.id] ?? <Text style={{ fontSize: 14 }}>{et.icon}</Text>}
                onPress={() => { setType(et.id); Haptics.selectionAsync(); }}
                onLongPress={() => handleLongPressType(et.id)} />
            ))}
            <Chip dashed label="+ New type" onPress={() => setShowNewTypeModal(true)} />
          </View>
          {!editEntry ? (
            <Pressable style={wj.ritualNote} accessibilityRole="link" onPress={() => router.push('/(tabs)/rituals')}>
              <Candle size={13} />
              <Text style={wj.ritualNoteText}>Ritual pages are written when you log a ritual. <Text style={wj.ritualNoteLink}>Open your schedule</Text></Text>
            </Pressable>
          ) : null}

          <FieldLabel note="required">Title</FieldLabel>
          <TextInput style={[wj.field, wj.title, focus === 'title' ? wj.fieldFocus : null]} value={title} onChangeText={setTitle}
            onFocus={() => setFocus('title')} onBlur={() => setFocus(null)} accessibilityLabel="Title, required"
            placeholder="Give it a title" placeholderTextColor={C.placeholder} returnKeyType="next" />

          <FieldLabel note="required">Your words</FieldLabel>
          <View style={[wj.field, wj.lined, focus === 'notes' ? wj.fieldFocus : null]}>
            <TextInput style={wj.notes} value={notes} onChangeText={setNotes}
              onFocus={() => setFocus('notes')} onBlur={() => setFocus(null)} accessibilityLabel="Your words, required"
              placeholder={prompt || 'What happened, and how did it feel?'} placeholderTextColor={C.placeholder} multiline textAlignVertical="top" />
            <View style={{ position: 'absolute', right: 12, bottom: 12 }} pointerEvents="none"><Quill size={22} color="rgba(227,201,138,0.45)" /></View>
          </View>

          <FieldLabel note="pick at least one">Mood</FieldLabel>
          <View style={wj.moodWrap}>
            {visibleMoods.map(m => {
              const on = selectedMoods.includes(m);
              return (
                <Pressable key={m} style={[wj.moodChip, on ? wj.moodChipOn : null]} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={m}
                  onPress={() => { setSelectedMoods(on ? selectedMoods.filter(x => x !== m) : [...selectedMoods, m]); Haptics.selectionAsync(); }}
                  delayLongPress={500}
                  onLongPress={() => showAlert('Remove this mood?', `"${m}" will no longer be offered.`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => { deleteMood(m); setSelectedMoods(selectedMoods.filter(x => x !== m)); } },
                  ])}>
                  <Text style={[wj.moodText, on ? wj.moodTextOn : null]}>{m}</Text>
                </Pressable>
              );
            })}
            {hiddenMoods > 0 ? (
              <Pressable style={[wj.moodChip, wj.moodChipGhost]} accessibilityRole="button" accessibilityLabel={`Show ${hiddenMoods} more moods`} onPress={() => setShowAllMoods(true)}>
                <Text style={wj.moodText}>+{hiddenMoods} more</Text>
              </Pressable>
            ) : null}
            {isAddingMood ? (
              <View style={wj.addMood}>
                <TextInput style={wj.addMoodInput} value={newMoodText} onChangeText={setNewMoodText} placeholder="New mood" placeholderTextColor={C.placeholder} autoFocus returnKeyType="done"
                  onSubmitEditing={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} />
                <Pressable onPress={() => { if (newMoodText.trim()) { addMood(newMoodText.trim()); setNewMoodText(''); } setIsAddingMood(false); }} hitSlop={8} accessibilityLabel="Add mood"><MaterialIcons name="check" size={17} color={C.done} /></Pressable>
                <Pressable onPress={() => { setIsAddingMood(false); setNewMoodText(''); }} hitSlop={8} accessibilityLabel="Cancel"><MaterialIcons name="close" size={17} color={C.textMuted} /></Pressable>
              </View>
            ) : (showAllMoods || hiddenMoods === 0) ? (
              <Pressable style={[wj.moodChip, wj.moodChipGhost]} accessibilityRole="button" onPress={() => { setIsAddingMood(true); Haptics.selectionAsync(); }}>
                <Text style={wj.moodText}>+ New mood</Text>
              </Pressable>
            ) : null}
          </View>

          <FieldLabel note="optional, separated by commas">Tags</FieldLabel>
          <TextInput style={[wj.field, wj.tags, focus === 'tags' ? wj.fieldFocus : null]} value={tags} onChangeText={setTags}
            onFocus={() => setFocus('tags')} onBlur={() => setFocus(null)} accessibilityLabel="Tags, optional"
            placeholder="moon, dream, breakthrough" placeholderTextColor={C.placeholder} autoCapitalize="none" />

          <FieldLabel note="optional: a sketch, a sky, a sign">Photo</FieldLabel>
          <View>
            <ImageField imageUrl={imageUrl} onImageChange={setImageUrl} uploadLabel="+ Add a photo" showCameraOption={true} previewSize={200} />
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
  save: { backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 20, height: 40, justifyContent: 'center', borderWidth: 1, borderColor: C.lavender },
  saveOff: { backgroundColor: 'transparent', borderColor: 'rgba(217,194,232,0.55)' },
  saveText: { fontFamily: F.sansSemi, fontSize: 14, color: C.ink },
  saveTextOff: { color: C.textSoft },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 10 },
  statusText: { flex: 1, fontFamily: F.sans, fontSize: 12.5, color: C.goldPale },
  statusDraft: { flexShrink: 1, fontFamily: F.sans, fontSize: 12, color: C.textMuted },
  statusLink: { fontFamily: F.sansMedium, fontSize: 12, color: C.textSoft, textDecorationLine: 'underline' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(30,14,60,0.62)' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  date: { fontFamily: F.display, fontSize: 24, color: C.textStrong },
  sky: { fontFamily: F.sans, fontSize: 12, color: C.goldDeep, marginTop: 2, letterSpacing: 0.2 },
  prompt: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(227,201,138,0.32)', backgroundColor: 'rgba(66,36,104,0.85)' },
  promptCap: { fontFamily: F.sansMedium, fontSize: 10.5, letterSpacing: 1.6, color: C.gold },
  promptQ: { fontFamily: F.displayItalic, fontSize: 21, lineHeight: 27, color: C.textStrong, marginTop: 7 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ritualNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  ritualNoteText: { flex: 1, fontFamily: F.sans, fontSize: 12.5, lineHeight: 18, color: C.textSoft },
  ritualNoteLink: { fontFamily: F.sansMedium, color: C.goldPale, textDecorationLine: 'underline' },
  // One field surface for title, words, tags and photo.
  field: { borderWidth: 1, borderColor: 'rgba(239,228,242,0.22)', borderRadius: 16, backgroundColor: 'rgba(22,10,46,0.60)' },
  fieldFocus: { borderColor: C.gold, backgroundColor: 'rgba(22,10,46,0.78)' },
  title: { fontFamily: F.display, fontSize: 26, color: C.textStrong, paddingHorizontal: 16, paddingVertical: 12 },
  lined: { minHeight: 200 },
  notes: { fontFamily: F.display, fontSize: 19, lineHeight: 29, color: C.textStrong, minHeight: 200, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 34 },
  moodWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  moodChip: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239,228,242,0.20)', paddingHorizontal: 11, paddingVertical: 5 },
  moodChipOn: { borderColor: C.lavender, backgroundColor: 'rgba(217,194,232,0.20)' },
  moodChipGhost: { borderStyle: 'dashed' },
  moodText: { fontFamily: F.sans, fontSize: 12.5, color: C.textSoft },
  moodTextOn: { fontFamily: F.sansMedium, color: C.textStrong },
  addMood: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(217,194,232,0.5)', paddingHorizontal: 11, paddingVertical: 4 },
  addMoodInput: { fontFamily: F.sans, fontSize: 12.5, color: C.textStrong, minWidth: 90, padding: 0 },
  tags: { fontFamily: F.sans, fontSize: 15, color: C.textStrong, paddingHorizontal: 16, paddingVertical: 12 },
  photo: { paddingHorizontal: 12, paddingVertical: 4 },
});
