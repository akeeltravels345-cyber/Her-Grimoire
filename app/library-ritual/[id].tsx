
import React, { useMemo, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../constants/theme';
import { StepsList } from '../../components/StepsEditor';
import { EFFECTIVENESS_STATS_ENABLED } from '../../constants/featureFlags';
import { useApp } from '../../contexts/AppContext';
import { useAlert } from '@/template';
import StarField from '../../components/StarField';
import ImageDisplay from '../../components/ImageDisplay';
import ImageField from '../../components/ImageField';
import ImageUploadButton from '../../components/ImageUploadButton';
import { resolveCategoryColor, resolveCategory } from '../../utils/categoryHelpers';
import { formatFullDate } from '../../utils/dateHelpers';
import { F, C } from '../../components/rd';
import { kit, TopBar, CircleBtn, PrimaryBtn, GhostBtn, Eyebrow, shortDate } from '../../components/rd/kit';
import { findAskForRitual } from '../../services/asks';

const scheduleLabels: Record<string, string> = {
  daily: 'Daily', weekly: 'Weekly', moon_phase: 'Moon Phase', as_needed: 'As Needed', monthly: 'Monthly',
};

export default function LibraryRitualDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { libraryRituals, rituals, manifestations, categories, categoryColors, deities, deityColors, deleteLibraryRitual, updateLibraryRitual } = useApp();
  const { showAlert } = useAlert();

  const libRitual = libraryRituals.find(r => r.id === id);

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editIntention, setEditIntention] = useState('');
  const [editOutcome, setEditOutcome] = useState('');
  const [editIngredients, setEditIngredients] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDeities, setEditDeities] = useState<string[]>([]);
  const [editSchedule, setEditSchedule] = useState<string>('as_needed');
  const [editScheduleDetail, setEditScheduleDetail] = useState<string | undefined>(undefined);
  const [editFeatureImageUrl, setEditFeatureImageUrl] = useState<string | undefined>(undefined);
  const [editReferenceImages, setEditReferenceImages] = useState<string[]>([]);

  // Image enlargement modal state
  const [enlargedImageUrl, setEnlargedImageUrl] = useState<string | null>(null);

  // Practice status
  const practiceRituals = useMemo(() => {
    if (!id) return [];
    return rituals.filter(r => r.libraryId === id);
  }, [rituals, id]);

  const inPractice = practiceRituals.length > 0;
  const totalPerformed = useMemo(() => {
    return practiceRituals.reduce((sum, r) => sum + r.timesPerformed, 0);
  }, [practiceRituals]);
  const completedCount = useMemo(() => {
    return practiceRituals.filter(r => r.status === 'completed').length;
  }, [practiceRituals]);

  // Effectiveness, from history: every manifestation this spell has been cast
  // for, how many stirred or came through, and the signs noticed on the way.
  const effectiveness = useMemo(() => {
    const byId = new Map<string, typeof manifestations[0]>();
    practiceRituals.forEach(r => { const a = findAskForRitual(r, manifestations); if (a) byId.set(a.id, a); });
    const records = Array.from(byId.values());
    const spilled = records.filter(m => m.status === 'spilled').length;
    const stirring = records.filter(m => m.status === 'stirring').length;
    const signs = records.reduce((n, m) => n + m.results.filter(x => x.type === 'sign').length, 0);
    return { tracked: records.length, spilled, stirring, signs };
  }, [practiceRituals, manifestations]);

  const startEditing = () => {
    if (!libRitual) return;
    setEditName(libRitual.name);
    setEditDescription(libRitual.description);
    setEditIntention(libRitual.intention);
    setEditOutcome(libRitual.tangibleOutcome);
    setEditIngredients(libRitual.ingredients?.join(',') || '');
    setEditCategory((libRitual.categories && libRitual.categories[0]) || libRitual.category || '');
    setEditDeities(libRitual.deities || []);
    setEditSchedule(libRitual.schedule);
    setEditScheduleDetail(libRitual.scheduleDetail);
    setEditFeatureImageUrl(libRitual.imageUrl);
    setEditReferenceImages(libRitual.referenceImages || []);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
  };

  const saveEdits = () => {
    if (!libRitual || !id) return;
    if (!editName.trim() || !editIntention.trim()) {
      showAlert('Required Fields', 'Name and intention are required.');
      return;
    }
    updateLibraryRitual(id as string, {
      name: editName.trim(),
      description: editDescription.trim(),
      intention: editIntention.trim(),
      category: editCategory,
      categories: editCategory ? [editCategory] : [],
      deities: editDeities.length > 0 ? editDeities : undefined,
      tangibleOutcome: editOutcome.trim(),
      ingredients: editIngredients.trim()
        ? editIngredients.split(',').map(i => i.trim()).filter(Boolean)
        : undefined,
      schedule: editSchedule as any,
      scheduleDetail: editScheduleDetail,
      imageUrl: editFeatureImageUrl,
      referenceImages: editReferenceImages.length > 0 ? editReferenceImages : undefined,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditing(false);
  };

  const handleDelete = () => {
    const practiceCount = rituals.filter(r => r.libraryId === id).length;
    const message = practiceCount > 0
      ? `Delete "${libRitual.name}" from your library? You have ${practiceCount} active practice instance${practiceCount === 1 ? '' : 's'} that will be preserved with all their history intact.`
      : `Delete "${libRitual.name}" from your library? This cannot be undone.`;

    showAlert(
      'Delete Spell?',
      message,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (id) {
              deleteLibraryRitual(id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              router.back();
            }
          },
        },
      ]
    );
  };

  if (!libRitual) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <SafeAreaView edges={['top']} style={{ flex: 1 }}>
          <StarField starCount={40} showShootingStar={false} />
          <View style={styles.notFound}>
            <MaterialIcons name="auto-stories" size={48} color={theme.textMuted} />
            <Text style={styles.notFoundTitle}>Spell not found</Text>
            <Pressable onPress={() => router.back()} style={styles.notFoundBtn}>
              <Text style={styles.notFoundBtnText}>Go Back</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const libCatId = (libRitual.categories && libRitual.categories[0]) || libRitual.category || '';
  const catObj = resolveCategory(libCatId, categories);
  const catColor = resolveCategoryColor(libCatId, categoryColors, categories);
  const ingredients = libRitual.ingredients?.filter(Boolean) || [];

  // ─── Redesign: view mode ───────────────────────────────────────────────────
  const SCHED: Record<string, string> = { daily: 'Daily', weekly: 'Weekly', moon_phase: 'By the moon', as_needed: 'As needed', monthly: 'Monthly', per_cycle: 'Each cycle' };
  const lastDone = practiceRituals.map(r => r.lastPerformed).filter(Boolean).sort().pop();
  const nextUp = practiceRituals
    .filter(r => r.scheduledDate && r.status !== 'completed' && (r.status as string) !== 'dismissed')
    .map(r => r.scheduledDate!).sort()[0];
  const openMenu = () => showAlert(libRitual.name, undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Add to practice', onPress: () => router.push({ pathname: '/add-to-practice', params: { libraryId: id } }) },
    { text: 'Edit spell', onPress: startEditing },
    { text: 'Delete', style: 'destructive', onPress: handleDelete },
  ]);
  const goToSchedule = () => {
    const next = practiceRituals.find(r => r.scheduledDate && new Date(r.scheduledDate) >= new Date())
      || [...practiceRituals].sort((a, b) => new Date(b.scheduledDate || 0).getTime() - new Date(a.scheduledDate || 0).getTime())[0];
    if (next?.scheduledDate) router.push({ pathname: '/(tabs)/rituals', params: { focusDate: next.scheduledDate } });
  };

  const renderView = () => (
    <View>
      <Eyebrow dot={catColor} text={`${catObj?.name || 'Spell'} · ${SCHED[libRitual.schedule] || libRitual.schedule}`} />
      <Text style={[kit.title, { fontSize: 46, lineHeight: 52, marginTop: 12 }]}>{libRitual.name}</Text>
      {libRitual.intention ? <Text style={[kit.lede, { marginTop: 10 }]}>{libRitual.intention}</Text> : null}

      <View style={sv.stats}>
        <View style={sv.stat}><Text style={sv.statVal}>{totalPerformed}</Text><Text style={sv.statLbl}>PERFORMED</Text></View>
        <View style={sv.stat}><Text style={sv.statVal}>{lastDone ? shortDate(lastDone) : '—'}</Text><Text style={sv.statLbl}>LAST</Text></View>
        <View style={sv.stat}><Text style={sv.statVal}>{nextUp ? shortDate(nextUp) : '—'}</Text><Text style={sv.statLbl}>NEXT</Text></View>
      </View>

      {libRitual.imageUrl ? (
        <Pressable style={{ alignItems: 'center', marginTop: 24 }} onPress={() => setEnlargedImageUrl(libRitual.imageUrl!)}>
          <ImageDisplay imageUri={libRitual.imageUrl} size={220} />
        </Pressable>
      ) : null}

      {libRitual.tangibleOutcome ? (
        <>
          <Text style={sv.label}>THE ASK</Text>
          <Text style={sv.quote}>“{libRitual.tangibleOutcome}”</Text>
        </>
      ) : null}

      {libRitual.description ? (
        <>
          <Text style={sv.label}>THE WORKING</Text>
          <StepsList value={libRitual.description} bodyStyle={[kit.body, { fontSize: 20, lineHeight: 29 }]} />
        </>
      ) : null}

      {ingredients.length > 0 ? (
        <>
          <Text style={sv.label}>YOU'LL NEED</Text>
          {ingredients.map((it, i) => (
            <View key={i} style={[sv.need, i === ingredients.length - 1 ? { borderBottomWidth: 0 } : null]}>
              <Text style={sv.needText}>{it.charAt(0).toUpperCase() + it.slice(1)}</Text>
            </View>
          ))}
        </>
      ) : null}

      {libRitual.referenceImages && libRitual.referenceImages.length > 0 ? (
        <>
          <Text style={sv.label}>REFERENCES</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {libRitual.referenceImages.map((u, i) => (
              <Pressable key={i} onPress={() => setEnlargedImageUrl(u)}><ImageDisplay imageUri={u} size={104} /></Pressable>
            ))}
          </View>
        </>
      ) : null}

      {EFFECTIVENESS_STATS_ENABLED && effectiveness.tracked > 0 ? (
        <>
          <Text style={sv.label}>FROM YOUR HISTORY</Text>
          <Text style={kit.lede}>
            {effectiveness.spilled > 0
              ? `Came to pass ${effectiveness.spilled} of ${effectiveness.tracked} time${effectiveness.tracked === 1 ? '' : 's'} you cast it for something · ${effectiveness.signs} sign${effectiveness.signs === 1 ? '' : 's'} along the way.`
              : `Cast toward ${effectiveness.tracked} ask${effectiveness.tracked === 1 ? '' : 's'} · ${effectiveness.signs} sign${effectiveness.signs === 1 ? '' : 's'} so far. Keep tending.`}
          </Text>
        </>
      ) : null}

      <Text style={sv.meta}>
        Written {shortDate(libRitual.createdAt)}{inPractice ? ` · in your practice ${practiceRituals.length} time${practiceRituals.length === 1 ? '' : 's'} · ${completedCount} done` : ''}
      </Text>
    </View>
  );


  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* Category-tinted wash fading from top */}
      <LinearGradient
        colors={[catColor + '28', catColor + '10', 'transparent']}
        locations={[0, 0.4, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320 }}
        pointerEvents="none"
      />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <StarField starCount={40} showShootingStar={false} />
      <TopBar
        left={<CircleBtn icon={editing ? 'close' : 'chevron-left'} onPress={editing ? cancelEditing : () => router.back()} label={editing ? 'Cancel editing' : 'Back'} />}
        title={editing ? 'Editing spell' : undefined}
        right={editing
          ? <Pressable onPress={saveEdits} style={sv.saveBtn}><Text style={sv.saveText}>Save</Text></Pressable>
          : <CircleBtn icon="more-horiz" onPress={openMenu} label="More" />}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 18, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
      >
        {editing ? (<>
        {/* Hero */}
        <View style={styles.ritualHeader}>
          {editing ? (
            <>
              <Text style={styles.editFieldLabel}>CATEGORY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                {categories.map(cat => {
                  const cColor = resolveCategoryColor(cat.id, categoryColors, categories);
                  const isActive = editCategory === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: isActive ? cColor + '20' : theme.surface, borderWidth: 1.5, borderColor: isActive ? cColor : theme.border }}
                      onPress={() => setEditCategory(cat.id)}
                    >
                      <MaterialIcons name={cat.icon as keyof typeof MaterialIcons.glyphMap} size={16} color={isActive ? cColor : theme.textMuted} />
                      <Text style={{ fontFamily: F.sansSemi, fontSize: 13, color: isActive ? cColor : theme.textMuted }}>{cat.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Text style={styles.editFieldLabel}>SPELL NAME</Text>
              <TextInput style={styles.editNameInput} value={editName} onChangeText={setEditName} multiline placeholderTextColor={theme.textMuted} placeholder="Spell name..." />

              <Text style={styles.editFieldLabel}>SCHEDULE</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                {(['daily', 'weekly', 'monthly', 'moon_phase', 'as_needed'] as const).map(sched => {
                  const isActive = editSchedule === sched;
                  return (
                    <Pressable
                      key={sched}
                      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: isActive ? theme.primary + '20' : theme.surface, borderWidth: 1.5, borderColor: isActive ? theme.primary : theme.border }}
                      onPress={() => { setEditSchedule(sched); setEditScheduleDetail(undefined); }}
                    >
                      <Text style={{ fontFamily: F.sansSemi, fontSize: 13, color: isActive ? theme.primary : theme.textMuted }}>{scheduleLabels[sched] || sched}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.editFieldLabel}>DEITIES & SPIRITUAL BEINGS</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {deities.map(deity => {
                  const dColor = deityColors[deity.id] || theme.accent;
                  const isSelected = editDeities.includes(deity.id);
                  return (
                    <Pressable
                      key={deity.id}
                      style={{ width: '47%', borderWidth: 1.5, borderRadius: 12, padding: 12, gap: 4, alignItems: 'center', borderColor: isSelected ? dColor : theme.border, backgroundColor: isSelected ? dColor + '18' : theme.surface }}
                      onPress={() => {
                        if (isSelected) {
                          setEditDeities(prev => prev.filter(d => d !== deity.id));
                        } else {
                          setEditDeities(prev => [...prev, deity.id]);
                        }
                      }}
                    >
                      <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name={deity.icon as keyof typeof MaterialIcons.glyphMap} size={22} color={isSelected ? dColor : theme.textMuted} />
                        {isSelected && (
                          <View style={{ position: 'absolute', bottom: -4, right: -4, width: 16, height: 16, borderRadius: 8, backgroundColor: dColor, alignItems: 'center', justifyContent: 'center' }}>
                            <MaterialIcons name="check" size={10} color="white" />
                          </View>
                        )}
                      </View>
                      <Text style={{ fontFamily: F.sansSemi, fontSize: 13, color: isSelected ? dColor : theme.textMuted }}>{deity.name}</Text>
                    </Pressable>
                  );
                })}
                <Pressable style={{ width: '47%', borderWidth: 1.5, borderRadius: 12, padding: 12, gap: 4, alignItems: 'center', borderColor: theme.border, backgroundColor: theme.surface, borderStyle: 'dashed' }} onPress={() => router.push('/manage-deities')}>
                  <MaterialIcons name="add" size={22} color={theme.textMuted} />
                  <Text style={{ fontFamily: F.sansSemi, fontSize: 13, color: theme.textMuted }}>New</Text>
                </Pressable>
              </View>

              {editSchedule === 'moon_phase' ? (
                <>
                  <Text style={styles.editFieldLabel}>MOON PHASE</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                    {['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'].map((emoji, idx) => {
                      const isActive = editScheduleDetail === idx.toString();
                      return (
                        <Pressable
                          key={idx}
                          style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: isActive ? theme.primary + '20' : theme.surface, borderWidth: 1.5, borderColor: isActive ? theme.primary : theme.border }}
                          onPress={() => setEditScheduleDetail(idx.toString())}
                        >
                          <Text style={{ fontFamily: F.sans, fontSize: 16 }}>{emoji}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </>
              ) : null}
            </>
          ) : (
            <>
              <View style={[styles.categoryRing, { borderColor: catColor + '50' }]}>
                <View style={[styles.categoryBadge, { backgroundColor: catColor + '20' }]}>
                  <MaterialIcons name={(catObj?.icon || 'auto-fix-high') as keyof typeof MaterialIcons.glyphMap} size={32} color={catColor} />
                </View>
              </View>
              <Text style={styles.ritualName}>{libRitual.name}</Text>
              <View style={styles.nameSeparator}>
                <View style={[styles.nameSeparatorLine, { backgroundColor: catColor + '50' }]} />
                <MaterialIcons name="auto-awesome" size={11} color={catColor} style={{ marginHorizontal: 8 }} />
                <View style={[styles.nameSeparatorLine, { backgroundColor: catColor + '50' }]} />
              </View>
              <View style={styles.tagRow}>
                <View style={[styles.tag, { backgroundColor: catColor + '20' }]}>
                  <Text style={[styles.tagText, { color: catColor }]}>{catObj?.name || libCatId}</Text>
                </View>
                {/* Display deities if any */}
                {libRitual.deities && libRitual.deities.length > 0 && libRitual.deities.map(deityId => {
                  const deity = deities.find(d => d.id === deityId);
                  const dColor = deityColors[deityId] || theme.accent;
                  return (
                    <View key={deityId} style={[styles.tag, { backgroundColor: dColor + '20' }]}>
                      <Text style={[styles.tagText, { color: dColor }]}>{deity?.name || deityId}</Text>
                    </View>
                  );
                })}
                <View style={styles.tag}>
                  <MaterialIcons name="schedule" size={12} color={theme.textSecondary} />
                  <Text style={styles.tagText}>{scheduleLabels[libRitual.schedule] || libRitual.schedule}</Text>
                </View>
                <View style={[styles.tag, { backgroundColor: inPractice ? theme.success + '20' : theme.accent + '15' }]}>
                  <MaterialIcons name={inPractice ? 'check-circle' : 'bookmark-border'} size={12} color={inPractice ? theme.success : theme.accent} />
                  <Text style={[styles.tagText, { color: inPractice ? theme.success : theme.accent }]}>
                    {inPractice ? 'In Practice' : 'Library Only'}
                  </Text>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Spell Reference Image */}
        {editing ? (
          <ImageField
            imageUrl={editFeatureImageUrl}
            onImageChange={setEditFeatureImageUrl}
            fieldLabel="Featured Image"
            uploadLabel={(hasImage) => hasImage ? "Replace Image" : "Add Featured Image"}
            showCameraOption={true}
            previewSize={180}
          />
        ) : libRitual.imageUrl ? (
          <View style={styles.imageSection}>
            <Text style={styles.imageSectionLabel}>FEATURED IMAGE</Text>
            <ImageDisplay imageUri={libRitual.imageUrl} size={220} />
          </View>
        ) : null}

        {/* Intention */}
        {(editing || libRitual.intention) ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>INTENTION</Text>
            <View style={styles.intentionBox}>
              <View style={styles.intentionBorder} />
              {editing ? (
  <TextInput style={[styles.intentionText, { borderBottomWidth: 1, borderBottomColor: theme.primary }]} value={editIntention} onChangeText={setEditIntention} placeholder="The purpose of this spell..." placeholderTextColor={theme.textMuted} multiline />
) : (
  <Text style={styles.intentionText}>{libRitual.intention}</Text>
)}
            </View>
          </View>
        ) : null}

        {/* Tangible Outcome — always visible in edit mode, hidden when empty in view mode */}
        {(editing || libRitual.tangibleOutcome) ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>PURPOSE / TANGIBLE OUTCOME</Text>
            <View style={styles.outcomeBox}>
              <View style={styles.outcomeBorder} />
              <View style={styles.outcomeContent}>
                <MaterialIcons name="track-changes" size={16} color={theme.accent} />
                {editing ? (
                  <TextInput
                    style={[styles.outcomeText, { borderBottomWidth: 1, borderBottomColor: theme.accent }]}
                    value={editOutcome}
                    onChangeText={setEditOutcome}
                    placeholder="Optional: a specific measurable result…"
                    placeholderTextColor={theme.textMuted}
                    multiline
                  />
                ) : (
                  <Text style={styles.outcomeText}>{libRitual.tangibleOutcome}</Text>
                )}
              </View>
            </View>
          </View>
        ) : null}

        {/* Description */}
        {(editing || libRitual.description) ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>RITUAL INSTRUCTIONS</Text>
            {editing ? (
  <TextInput style={[styles.descriptionText, { borderBottomWidth: 1, borderBottomColor: theme.border, minHeight: 80 }]} value={editDescription} onChangeText={setEditDescription} placeholder="Steps, process, special notes..." placeholderTextColor={theme.textMuted} multiline />
) : (
  <StepsList value={libRitual.description} bodyStyle={styles.descriptionText} />
)}
          </View>
        ) : null}

        {/* Ingredients */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>INGREDIENTS & MATERIALS</Text>
          {editing ? (
            <View>
              {editIngredients.split(',').map((ing, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                  <TextInput
                    style={{ fontFamily: F.sans, flex: 1, backgroundColor: theme.surface, borderRadius: 8, padding: 10, fontSize: 14, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border }}
                    value={ing.trim()}
                    onChangeText={(text) => {
                      const parts = editIngredients.split(',');
                      parts[i] = text;
                      setEditIngredients(parts.join(','));
                    }}
                    placeholder="Ingredient..."
                    placeholderTextColor={theme.textMuted}
                  />
                  <Pressable
                    hitSlop={12}
                    onPress={() => {
                      const parts = editIngredients.split(',').filter((_, idx) => idx !== i);
                      setEditIngredients(parts.length > 0 ? parts.join(',') : '');
                    }}
                  >
                    <MaterialIcons name="remove-circle-outline" size={24} color={theme.error} />
                  </Pressable>
                </View>
              ))}
              <Pressable
                hitSlop={12}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingVertical: 10, paddingHorizontal: 4 }}
                onPress={() => {
                  setEditIngredients(editIngredients.length > 0 ? editIngredients + ',' : '');
                }}
              >
                <MaterialIcons name="add-circle-outline" size={22} color={theme.primary} />
                <Text style={{ fontFamily: F.sansSemi, fontSize: 14, color: theme.primary }}>Add Ingredient</Text>
              </Pressable>
            </View>
          ) : ingredients.length > 0 ? (
            <View style={styles.ingredientGrid}>
              {ingredients.map((ing, i) => (
                <View key={i} style={styles.ingredientChip}>
                  <MaterialIcons name="fiber-manual-record" size={6} color={theme.primary} />
                  <Text style={styles.ingredientText}>{ing}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ fontFamily: F.displayItalic, fontSize: 16, color: theme.textMuted }}>No ingredients added yet</Text>
          )}
        </View>

        {/* Reference Images */}
        {editing ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>REFERENCE IMAGES</Text>
            <Text style={styles.imageLabelHint}>Optional: sigils, altar setups, inspiration, etc.</Text>
            {editReferenceImages.length > 0 && (
              <View style={styles.referenceImagesGrid}>
                {editReferenceImages.map((imgUrl, idx) => (
                  <View key={idx} style={styles.referenceImageItem}>
                    <Pressable onPress={() => setEnlargedImageUrl(imgUrl)}>
                      <ImageDisplay imageUri={imgUrl} size={100} />
                    </Pressable>
                    <Pressable
                      style={styles.removeRefImageBtn}
                      onPress={() => setEditReferenceImages(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <MaterialIcons name="close" size={16} color={theme.background} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            <ImageUploadButton
              onImageSelect={(url) => setEditReferenceImages([...editReferenceImages, url])}
              label={editReferenceImages.length > 0 ? "Add Another Reference" : "Add Reference Image"}
              showCameraOption={true}
            />
          </View>
        ) : libRitual.referenceImages && libRitual.referenceImages.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>REFERENCE IMAGES</Text>
            <View style={styles.referenceImagesGrid}>
              {libRitual.referenceImages.map((imgUrl, idx) => (
                <Pressable key={idx} onPress={() => setEnlargedImageUrl(imgUrl)}>
                  <ImageDisplay imageUri={imgUrl} size={120} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* Practice History */}
        {practiceRituals.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>PRACTICE INSTANCES</Text>
            <View style={[styles.statsRow, { backgroundColor: catColor + '12', borderRadius: theme.radius.md, padding: 16 }]}>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: catColor }]}>{practiceRituals.length}</Text>
                <Text style={styles.statLabel}>Active</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: theme.success }]}>{completedCount}</Text>
                <Text style={styles.statLabel}>Completed</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: theme.primary }]}>{totalPerformed}</Text>
                <Text style={styles.statLabel}>Logged</Text>
              </View>
            </View>

            {EFFECTIVENESS_STATS_ENABLED && effectiveness.tracked > 0 ? (
              <View style={styles.effectivenessCard}>
                <Text style={styles.effectivenessTitle}>EFFECTIVENESS · FROM YOUR HISTORY</Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: '#E8C88A' }]}>{effectiveness.spilled}</Text>
                    <Text style={styles.statLabel}>Manifested</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: '#4EA8DE' }]}>{effectiveness.stirring}</Text>
                    <Text style={styles.statLabel}>Stirring</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: theme.textSecondary }]}>{effectiveness.signs}</Text>
                    <Text style={styles.statLabel}>Signs</Text>
                  </View>
                </View>
                <Text style={styles.effectivenessSummary}>
                  {effectiveness.spilled > 0
                    ? `This working has come through ${effectiveness.spilled} of ${effectiveness.tracked} time${effectiveness.tracked === 1 ? '' : 's'} you cast it for something.`
                    : `Tracked toward ${effectiveness.tracked} manifestation${effectiveness.tracked === 1 ? '' : 's'}. Nothing has come through yet; keep tending.`}
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Created date */}
        <View style={styles.metaRow}>
          <MaterialIcons name="calendar-today" size={12} color={theme.textMuted} />
          <Text style={styles.metaText}>
            Added {formatFullDate(libRitual.createdAt)}
          </Text>
        </View>
        </>) : renderView()}
      </ScrollView>

      {/* Image Enlargement Modal */}
      <Modal visible={enlargedImageUrl !== null} transparent onRequestClose={() => setEnlargedImageUrl(null)}>
        <Pressable
          style={styles.enlargedImageModal}
          onPress={() => setEnlargedImageUrl(null)}
        >
          <View style={styles.enlargedImageContainer}>
            {enlargedImageUrl && <ImageDisplay imageUri={enlargedImageUrl} size={300} />}
            <Pressable
              style={styles.enlargedImageClose}
              onPress={() => setEnlargedImageUrl(null)}
            >
              <MaterialIcons name="close" size={24} color={theme.textPrimary} />
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {!editing ? (
        <View style={[kit.footer, { position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 12 }]}>
          {inPractice ? (
            <>
              <GhostBtn label="In your schedule" onPress={goToSchedule} style={{ flex: 1 }} />
              <PrimaryBtn label="Add again" onPress={() => router.push({ pathname: '/add-to-practice', params: { libraryId: id } })} style={{ flex: 1 }} />
            </>
          ) : (
            <GhostBtn label="Add to practice" onPress={() => router.push({ pathname: '/add-to-practice', params: { libraryId: id } })} style={{ flex: 1 }} />
          )}
        </View>
      ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  backBtn: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  headerAction: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center',
    marginLeft: 4,
  },

  // Not Found
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  notFoundTitle: { fontFamily: F.sansSemi, fontSize: 17, color: theme.textSecondary },
  notFoundBtn: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: theme.primary, borderRadius: theme.radius.md },
  notFoundBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.background },

  // Hero
  ritualHeader: { alignItems: 'center', paddingBottom: 20, paddingTop: 8 },
  categoryRing: { width: 88, height: 88, borderRadius: 44, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  categoryBadge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  ritualName: { fontFamily: F.display, fontSize: 30, color: theme.textPrimary, textAlign: 'center', marginBottom: 10, lineHeight: 37 },
  nameSeparator: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, width: '60%' },
  nameSeparatorLine: { flex: 1, height: 1 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, backgroundColor: theme.surfaceLight },
  tagText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textSecondary },

  // Image
  imageSection: { alignItems: 'center', marginBottom: 24, paddingVertical: 12 },
  imageSectionLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' as const },
  referenceImagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },

  // Edit mode hero
  editFieldLabel: { fontFamily: F.sansSemi, fontSize: 11, color: theme.textMuted, textTransform: 'uppercase' as const, letterSpacing: 0.5, marginBottom: 8, marginTop: 4, alignSelf: 'flex-start' },
  editNameInput: { fontFamily: F.display, width: '100%', backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 14, fontSize: 23, color: theme.textPrimary, borderWidth: 1.5, borderColor: theme.primary + '30', textAlign: 'center', marginBottom: 8 },

  // Sections
  section: { marginBottom: 24 },
  sectionLabel: {
    fontFamily: F.sansSemi,
    fontSize: 10, color: theme.textMuted,
    letterSpacing: 1.2, marginBottom: 10,
    textTransform: 'uppercase' as const,
  },

  // Intention
  intentionBox: { flexDirection: 'row' },
  intentionBorder: {
    width: 3, backgroundColor: theme.primary, borderRadius: 2,
    marginRight: 14,
  },
  intentionText: {
    fontFamily: F.displayItalic,
    flex: 1, fontSize: 17, color: theme.textPrimary, lineHeight: 26,
  },

  // Outcome
  outcomeBox: { flexDirection: 'row' },
  outcomeBorder: {
    width: 3, backgroundColor: theme.accent, borderRadius: 2,
    marginRight: 14,
  },
  outcomeContent: {
    flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: theme.accent + '08', borderRadius: theme.radius.sm,
    padding: 14,
  },
  outcomeText: {
    fontFamily: F.sansMedium,
    flex: 1, fontSize: 15, color: theme.textPrimary, lineHeight: 22,
  },

  // Description
  descriptionText: {
    fontFamily: F.sans,
    fontSize: 15, color: theme.textSecondary, lineHeight: 22,
  },

  // Image editing
  imageLabelHint: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, marginBottom: 12 },
  referenceImageItem: { position: 'relative' },
  removeRefImageBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: theme.error, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', shadowColor: theme.error, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4 },

  // Ingredients
  ingredientGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ingredientChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
  },
  ingredientText: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textPrimary },

  // Practice Stats
  statsRow: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 18, ...theme.shadows.card },
  effectivenessCard: { marginTop: 10, backgroundColor: 'rgba(232,200,138,0.06)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.2)', borderRadius: theme.radius.md, padding: 14 },
  effectivenessTitle: { fontFamily: F.sansSemi, fontSize: 10, color: '#E8C88A', letterSpacing: 1.2, marginBottom: 10 },
  effectivenessSummary: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textSecondary, lineHeight: 19, marginTop: 10 },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, marginBottom: 4 },
  statLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, textTransform: 'uppercase' as const, letterSpacing: 0.5 },
  statDivider: { width: 1, backgroundColor: theme.border, marginVertical: 4 },

  // Meta
  metaRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingTop: 8,
  },
  metaText: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted },

  // Floating Bar
  floatingBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 20, paddingTop: 12,
    backgroundColor: theme.background,
    borderTopWidth: 1, borderTopColor: theme.border,
  },
  addPracticeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.primary, borderRadius: theme.radius.md,
    paddingVertical: 16,
    ...theme.shadows.elevated,
  },
  addPracticeBtnText: { fontFamily: F.sansSemi, fontSize: 16, color: theme.background },
  viewPracticeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.surface, borderRadius: theme.radius.md,
    paddingVertical: 16, borderWidth: 1.5, borderColor: theme.border, marginRight: 8,
  },
  viewPracticeBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textPrimary },
  addAnotherBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.success + '15', borderRadius: theme.radius.md,
    paddingVertical: 16, borderWidth: 1.5, borderColor: theme.success + '40',
  },
  addAnotherBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.success },

  // Enlarged Image Modal
  enlargedImageModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  enlargedImageContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  enlargedImageClose: {
    position: 'absolute',
    top: -16,
    right: -16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const sv = StyleSheet.create({
  saveBtn: { backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 18, height: 40, justifyContent: 'center' },
  saveText: { fontFamily: F.sansSemi, fontSize: 14, color: C.ink },
  stats: { flexDirection: 'row', marginTop: 28, paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.hair },
  stat: { flex: 1 },
  statVal: { fontFamily: F.sansMedium, fontSize: 24, color: C.textStrong },
  statLbl: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.8, color: C.cap, marginTop: 4 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 2, color: C.cap, marginTop: 32, marginBottom: 12 },
  quote: { fontFamily: F.displayItalic, fontSize: 23, lineHeight: 29, color: C.textStrong },
  need: { paddingVertical: 14, borderBottomWidth: 1, borderColor: C.hair },
  needText: { fontFamily: F.display, fontSize: 21, color: C.textStrong },
  meta: { fontFamily: F.displayItalic, fontSize: 15, color: C.textMuted, marginTop: 30 },
});
