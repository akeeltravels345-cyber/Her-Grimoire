import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../constants/theme';
import { useApp } from '../../contexts/AppContext';
import { useAlert } from '@/template';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { resolveCategoryColor } from '../../utils/categoryHelpers';
import StarField from '../../components/StarField';
import ImageDisplay from '../../components/ImageDisplay';
import { formatFullDateWithDay } from '../../utils/dateHelpers';
import { F, C, Moon, Ornament } from '../../components/rd';
import { TopBar, CircleBtn, Chip, Candle, Quill, nightOf, shortDate, phaseName, dayPlanet, WEEKDAYS } from '../../components/rd/kit';
import PlanetVisual from '../../components/PlanetVisual';
import { findAskForRitual } from '../../services/asks';
import { getRecentActivity } from '../../services/mockData';
import { pinned, HeaderFade, skyParts } from '../../components/journal/shared';

const MOOD_COLORS: Record<string, string> = {
  Empowered: '#7B337E', Aligned: '#5EBDAA', Renewed: '#6667AB',
  Elevated: '#C9847A', Balanced: '#5EBD8A', Connected: '#6667AB',
  Transformed: '#8B5CF6', Inspired: '#C9A84C', Grounded: '#5EBD8A',
  Amazed: '#F59E0B', Peaceful: '#5EBD8A',
};

const TYPE_COLORS: Record<string, string> = {
  reflection: '#5EBDAA', dream: '#6667AB', encounter: '#C9847A',
  insight: '#C9A84C', reminder: '#E85D6F',
};

export default function JournalEntryDetailScreen() {
  const { id, ritualId } = useLocalSearchParams<{ id: string; ritualId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { rituals, standaloneEntries, categoryColors, categories,
    updateJournalEntry, deleteJournalEntry, updateStandaloneEntry, deleteStandaloneEntry,
    moods, journalEntryTypes, manifestations } = useApp();
  const { showAlert } = useAlert();

  const [isEditing, setIsEditing] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editMood, setEditMood] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editTags, setEditTags] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Resolve entry — ritual or standalone
  const ritual = ritualId ? rituals.find(r => r.id === ritualId) : undefined;
  const ritualEntry = ritual?.journal.find(e => e.id === id);
  const standaloneEntry = !ritualId ? standaloneEntries.find(e => e.id === id) : undefined;

  const isRitual = Boolean(ritualEntry);
  const entry = ritualEntry ?? standaloneEntry;

  if (!entry) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.sans, color: theme.textSecondary, fontSize: 16 }}>Entry not found</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ fontFamily: F.sansSemi, color: theme.primary }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const catColor = ritual
    ? resolveCategoryColor((ritual.categories && ritual.categories[0]) || ritual.category, categoryColors, categories)
    : entry && 'type' in entry
    ? (TYPE_COLORS[(entry as any).type] || theme.accent)
    : theme.accent;

  const entryMood = (entry.moods && entry.moods[0]) || entry.mood || '';
  const moodColor = MOOD_COLORS[entryMood] || theme.accent;

  const formattedDate = formatFullDateWithDay(entry.date);

  const startEditing = () => {
    setEditNotes(entry.notes);
    setEditMood(entryMood);
    if (!isRitual && standaloneEntry) {
      setEditTitle(standaloneEntry.title);
      setEditTags(standaloneEntry.tags?.join(', ') || '');
    }
    setIsEditing(true);
  };

  const saveEdits = async () => {
    setIsSaving(true);
    try {
      if (isRitual && ritualId) {
        updateJournalEntry(ritualId, id, {
          notes: editNotes.trim(),
          moods: editMood ? [editMood] : entry.moods,
        });
      } else if (standaloneEntry) {
        updateStandaloneEntry(standaloneEntry.id, {
          title: editTitle.trim() || standaloneEntry.title,
          notes: editNotes.trim(),
          moods: editMood ? [editMood] : standaloneEntry.moods,
          tags: editTags.trim() ? editTags.split(',').map(t => t.trim()).filter(Boolean) : [],
        });
      }
      setIsEditing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    showAlert(
      'Delete Entry?',
      'This journal entry will be permanently removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (isRitual && ritualId) {
              deleteJournalEntry(ritualId, id);
            } else if (standaloneEntry) {
              deleteStandaloneEntry(standaloneEntry.id);
            }
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            router.back();
          },
        },
      ]
    );
  };

  const getTypeInfo = () => {
    if (!standaloneEntry) return null;
    const t = journalEntryTypes.find(et => et.id === (standaloneEntry as any).type);
    return t || { icon: '📖', label: 'Note' };
  };

  const typeInfo = getTypeInfo();
  const tags = standaloneEntry?.tags || [];

  // ─── Redesign ──────────────────────────────────────────────────────────────
  const allMoods = (entry.moods && entry.moods.length > 0 ? entry.moods : (entry.mood ? [entry.mood] : []));
  const d = new Date(entry.date);
  const stamp = skyParts(entry.date, 'cosmicContext' in entry ? (entry as any).cosmicContext : null);

  // Neighbours in the same order the journal lists them (newest first).
  const ordered = [
    ...getRecentActivity(rituals).map(e => ({ id: e.id, ritualId: e.ritualId as string | undefined, title: e.ritualName, date: e.date })),
    ...standaloneEntries.map(e => ({ id: e.id, ritualId: undefined as string | undefined, title: e.title, date: e.date })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const at = ordered.findIndex(e => e.id === id && (e.ritualId || undefined) === (isRitual ? ritualId : undefined));
  const newer = at > 0 ? ordered[at - 1] : undefined;
  const older = at >= 0 && at < ordered.length - 1 ? ordered[at + 1] : undefined;
  const goTo = (e: { id: string; ritualId?: string }) => {
    Haptics.selectionAsync();
    router.replace({ pathname: '/journal-entry/[id]' as any, params: e.ritualId ? { id: e.id, ritualId: e.ritualId } : { id: e.id } });
  };
  const askLink = findAskForRitual(ritual, manifestations);
  const kindLabel = isRitual ? 'Ritual' : (typeInfo?.label || 'Note');
  const kindIcon = isRitual ? <Candle size={13} />
    : (standaloneEntry as any)?.type === 'dream' ? <MaterialIcons name="nightlight-round" size={14} color={C.lavender} />
    : (standaloneEntry as any)?.type === 'encounter' ? <MaterialIcons name="visibility" size={14} color={C.rose} />
    : <Quill size={14} color={C.lavender} />;
  const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={[catColor + '22', catColor + '08', 'transparent']}
        locations={[0, 0.35, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 260 }}
        pointerEvents="none"
      />
      <StarField starCount={30} showShootingStar={false} />
      <TopBar
        style={[pinned, { paddingTop: insets.top + 6 }]}
        left={<CircleBtn icon={isEditing ? 'close' : 'chevron-left'} onPress={isEditing ? () => setIsEditing(false) : () => router.back()} label={isEditing ? 'Cancel' : 'Back'} />}
        title="Book of nights"
        right={isEditing
          ? <Pressable onPress={saveEdits} style={je.save}><Text style={je.saveText}>Save</Text></Pressable>
          : <Pressable onPress={startEditing} style={je.edit} accessibilityRole="button" accessibilityLabel="Edit this entry">
              <MaterialIcons name="edit" size={15} color={C.ink} /><Text style={je.saveText}>Edit</Text>
            </Pressable>}
      />
      <HeaderFade />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 22, paddingBottom: insets.bottom + 40, flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={je.metaRow}>
          <Pressable disabled={!isRitual} onPress={() => ritualId && router.push(`/ritual/${ritualId}`)} style={[je.kind, { borderColor: catColor + '88', backgroundColor: catColor + '1F' }]}>
            {kindIcon}<Text style={je.kindText}>{kindLabel}</Text>
          </Pressable>
          <Text style={je.when}>{WEEKDAYS[d.getDay()].slice(0, 3)}, {shortDate(d)} · {timeStr}</Text>
        </View>

        {isEditing && !isRitual ? (
          <TextInput value={editTitle} onChangeText={setEditTitle} placeholder="Give it a title…" placeholderTextColor={C.placeholder} style={je.titleInput} />
        ) : (
          <Text style={je.title}>{isRitual ? ritual?.name : (standaloneEntry as any)?.title}</Text>
        )}

        <View style={je.stamp}>
          <Moon size={20} date={nightOf(d)} />
          {stamp.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {i > 0 ? <PlanetVisual planetKey={planetKeyIn(p) || dayPlanet(d).key} size={15} showGlow={false} /> : null}
              <Text style={je.stampText}>{p}</Text>
              {i < stamp.length - 1 ? <Text style={je.stampDot}>·</Text> : null}
            </View>
          ))}
        </View>

        {isEditing ? (
          <TextInput value={editNotes} onChangeText={setEditNotes} placeholder="Write your thoughts, dreams, observations…" placeholderTextColor={C.placeholder} multiline textAlignVertical="top" autoFocus style={je.notesInput} />
        ) : (
          <Text style={je.notes}>{entry.notes || 'No words were written this night.'}</Text>
        )}

        {'imageUrl' in entry && entry.imageUrl ? (
          <View style={{ marginTop: 22, alignItems: 'center' }}><ImageDisplay imageUri={entry.imageUrl} size={260} /></View>
        ) : null}

        <Ornament label="How it felt" style={je.orn} />
        {isEditing ? (
          <View style={je.wrap}>
            {moods.map(m => <Chip key={m} label={m} on={editMood === m} onPress={() => { setEditMood(editMood === m ? '' : m); Haptics.selectionAsync(); }} />)}
          </View>
        ) : allMoods.length > 0 ? (
          <View style={je.wrap}>
            {allMoods.map((m, i) => <View key={m} style={[je.mood, { borderColor: MOODS_TINT[i % MOODS_TINT.length] }]}><Text style={je.moodText}>{m}</Text></View>)}
          </View>
        ) : <Text style={je.quiet}>No mood was named.</Text>}

        {!isRitual ? (
          <>
            <Ornament label="Tags" style={je.orn} />
            {isEditing ? (
              <TextInput value={editTags} onChangeText={setEditTags} placeholder="dream, water, key…" placeholderTextColor={C.placeholder} style={je.tagsInput} />
            ) : tags.length > 0 ? (
              <View style={je.wrap}>{tags.map(t => <View key={t} style={je.tag}><Text style={je.tagText}>#{t}</Text></View>)}</View>
            ) : <Text style={je.quiet}>No tags.</Text>}
          </>
        ) : null}

        {askLink && !isEditing ? (
          <Pressable style={je.link} onPress={() => router.push(`/manifestation/${askLink.id}`)}>
            <MaterialIcons name="all-inclusive" size={20} color={C.done} />
            <View style={{ flex: 1 }}>
              <Text style={je.linkCap}>LINKED TO AN ASK</Text>
              <Text style={je.linkText}>{askLink.intention}</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
          </Pressable>
        ) : null}

        {!isEditing ? (
          <View style={je.footer}>
            <View style={je.navRow}>
              {older ? (
                <Pressable style={je.nav} onPress={() => goTo(older)} accessibilityRole="link" accessibilityLabel={`Earlier entry: ${older.title}`}>
                  <MaterialIcons name="chevron-left" size={18} color={C.goldDeep} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={je.navCap}>EARLIER · {shortDate(older.date).toUpperCase()}</Text>
                    <Text style={je.navTitle} numberOfLines={1}>{older.title}</Text>
                  </View>
                </Pressable>
              ) : <View style={{ flex: 1 }} />}
              {newer ? (
                <Pressable style={[je.nav, { justifyContent: 'flex-end' }]} onPress={() => goTo(newer)} accessibilityRole="link" accessibilityLabel={`Later entry: ${newer.title}`}>
                  <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                    <Text style={je.navCap}>LATER · {shortDate(newer.date).toUpperCase()}</Text>
                    <Text style={je.navTitle} numberOfLines={1}>{newer.title}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={18} color={C.goldDeep} />
                </Pressable>
              ) : <View style={{ flex: 1 }} />}
            </View>
            <Pressable style={je.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/journal' as any))} accessibilityRole="link">
              <Quill size={13} color={C.goldPale} /><Text style={je.backText}>Back to the journal</Text>
            </Pressable>
            <Pressable style={je.del} onPress={handleDelete} hitSlop={8} accessibilityRole="button" accessibilityLabel="Delete this entry">
              <MaterialIcons name="delete-outline" size={15} color={C.textMuted} /><Text style={je.delText}>Delete this entry</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {/* Loading overlay */}
      {isSaving && (
        <Modal transparent={true} visible={isSaving} animationType="none">
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ backgroundColor: theme.backgroundSecondary, borderRadius: theme.radius.lg, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: theme.border }}>
              <LoadingSpinner size={52} color={theme.primary} />
              <Text style={{ fontFamily: F.sansSemi, marginTop: 20, fontSize: 16, color: theme.textPrimary }}>Saving...</Text>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingBottom: 8,
  },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  saveBtn: { backgroundColor: theme.success },

  entryHero: { paddingTop: 12, paddingBottom: 20 },
  sourcePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1,
    borderColor: theme.border, marginBottom: 14,
  },
  sourceDot: { width: 8, height: 8, borderRadius: 4 },
  sourceText: { fontFamily: F.sansSemi, fontSize: 12 },

  titleInput: {
    fontFamily: F.display,
    fontSize: 25, color: theme.textPrimary, borderBottomWidth: 1,
    borderBottomColor: theme.border, paddingBottom: 8, marginBottom: 8,
  },
  entryTitle: {
    fontFamily: F.display,
    fontSize: 28, color: theme.textPrimary, lineHeight: 35, marginBottom: 6,
  },
  entryDate: { fontFamily: F.sans, fontSize: 13, color: theme.textSecondary, marginBottom: 12 },

  moodBadge: {
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1,
  },
  moodText: { fontFamily: F.sansSemi, fontSize: 12 },
  moodEditRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  moodChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border,
  },
  moodChipText: { fontFamily: F.sansMedium, fontSize: 12, color: theme.textMuted },

  cosmicCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.primary + '10', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: theme.primary + '20',
    marginBottom: 20,
  },
  cosmicText: { fontFamily: F.displayItalic, flex: 1, fontSize: 14, color: theme.textSecondary, lineHeight: 20 },

  separator: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  separatorLine: { flex: 1, height: 1 },

  notesText: {
    fontFamily: F.display,
    fontSize: 18, color: theme.textPrimary, lineHeight: 31,
  },
  notesEditInput: {
    fontFamily: F.display,
    fontSize: 18, color: theme.textPrimary, lineHeight: 31, minHeight: 200,
    backgroundColor: theme.surface, borderRadius: theme.radius.md,
    padding: 16, borderWidth: 1, borderColor: theme.border,
  },

  fieldLabel: {
    fontFamily: F.sansSemi,
    fontSize: 10, color: theme.textMuted,
    letterSpacing: 1.2, marginBottom: 8, textTransform: 'uppercase' as const,
  },
  tagsInput: {
    fontFamily: F.sans,
    backgroundColor: theme.surface, borderRadius: theme.radius.md,
    padding: 12, fontSize: 14, color: theme.textPrimary,
    borderWidth: 1, borderColor: theme.border,
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 },
  tagChip: { backgroundColor: theme.surfaceLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  tagText: { fontFamily: F.sansMedium, fontSize: 12, color: theme.accent },

  imageSection: { alignItems: 'center', marginTop: 24, marginBottom: 24 },
  imageLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' as const },
});

const MOODS_TINT = ['rgba(227,201,138,0.7)', 'rgba(159,221,185,0.7)', 'rgba(217,194,232,0.7)', 'rgba(232,160,172,0.7)'];
const PLANET_NAMES = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const planetKeyIn = (s: string) => PLANET_NAMES.find(p => s.toLowerCase().includes(p));

const je = StyleSheet.create({
  save: { backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 18, height: 40, justifyContent: 'center' },
  saveText: { fontFamily: F.sansSemi, fontSize: 14, color: C.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  kindText: { fontFamily: F.sansMedium, fontSize: 13.5, color: C.textStrong },
  when: { fontFamily: F.sans, fontSize: 13.5, color: C.textSoft },
  title: { fontFamily: F.display, fontSize: 42, lineHeight: 48, color: C.textStrong, marginTop: 20 },
  titleInput: { fontFamily: F.display, fontSize: 36, color: C.textStrong, marginTop: 18, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.hair },
  stamp: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 18, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 18, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.55)' },
  stampText: { fontFamily: F.sans, fontSize: 13.5, color: C.text },
  stampDot: { fontFamily: F.sans, fontSize: 13.5, color: C.textMuted, marginLeft: 2 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 16, height: 40 },
  footer: { marginTop: 'auto', paddingTop: 40 },
  navRow: { flexDirection: 'row', gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(227,201,138,0.20)', paddingVertical: 14 },
  nav: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  navCap: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.4, color: C.goldDeep },
  navTitle: { fontFamily: F.display, fontSize: 17, color: C.textStrong, marginTop: 2 },
  back: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(227,201,138,0.5)', backgroundColor: 'rgba(227,201,138,0.08)', height: 44 },
  backText: { fontFamily: F.sansMedium, fontSize: 14, color: C.goldPale },
  del: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18 },
  delText: { fontFamily: F.sans, fontSize: 12.5, color: C.textMuted },
  notes: { fontFamily: F.display, fontSize: 21, lineHeight: 33, color: C.textStrong, marginTop: 26 },
  notesInput: { fontFamily: F.display, fontSize: 20, lineHeight: 31, color: C.textStrong, marginTop: 24, minHeight: 220 },
  orn: { marginTop: 32, marginBottom: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mood: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  moodText: { fontFamily: F.sansMedium, fontSize: 14, color: C.textStrong },
  quiet: { fontFamily: F.displayItalic, fontSize: 16, color: C.textMuted },
  tag: { borderWidth: 1, borderColor: 'rgba(227,201,138,0.40)', backgroundColor: 'rgba(227,201,138,0.12)', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 6 },
  tagText: { fontFamily: F.sans, fontSize: 14, color: C.goldPale },
  tagsInput: { fontFamily: F.displayItalic, fontSize: 17, color: C.textStrong, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 30, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.55)' },
  linkCap: { fontFamily: F.sansMedium, fontSize: 10.5, letterSpacing: 1.6, color: C.cap },
  linkText: { fontFamily: F.display, fontSize: 20, color: C.textStrong, marginTop: 3 },
});
