import RitualReminderField from '../../components/RitualReminderField';
import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../constants/theme';
import { StepsList } from '../../components/StepsEditor';
import { useApp } from '../../contexts/AppContext';
import { useAlert } from '@/template';
import { getComputedStatus, getDaysUntil as getDaysUntilCount, Ritual } from '../../services/mockData';
import StarField from '../../components/StarField';
import ImageDisplay from '../../components/ImageDisplay';
import { RitualHeader } from '../../components/RitualHeader';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { DetailPageSkeleton } from '../../components/LoadingSkeleton';
import { resolveCategoryColor, resolveCategory } from '../../utils/categoryHelpers';
import { formatFullDate, formatFullDateWithDay, getCountdownLabel, getDaysUntil, formatShortDate, formatDateWithShortDay, formatDateWithDayAndYear, formatDateWithLongDay, formatShortMonthYear } from '../../utils/dateHelpers';
import SimpleDatePicker from '../../components/SimpleDatePicker';
import { F, C, Moon, Spark, Ornament } from '../../components/rd';
import { kit, TopBar, CircleBtn, PrimaryBtn, GhostBtn, Eyebrow, Candle, nightOf, shortDate, longDate, phaseName, moonDrift, dayPlanet } from '../../components/rd/kit';
import PlanetVisual from '../../components/PlanetVisual';
import RescheduleSheet from '../../components/rd/RescheduleSheet';
import { findAskForRitual, findAsksForRitual } from '../../services/asks';

const scheduleLabels: Record<string, string> = {
  daily: 'Daily', weekly: 'Weekly', moon_phase: 'Moon Phase', as_needed: 'As Needed', monthly: 'Monthly',
};

const MOON_PHASE_NAMES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
const MOON_PHASE_EMOJIS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];

function getScheduleLabel(schedule: string, scheduleDetail?: string): string {
  if (schedule === 'moon_phase' && scheduleDetail != null) {
    const idx = parseInt(scheduleDetail);
    if (!isNaN(idx) && idx >= 0 && idx < 8) return `${MOON_PHASE_EMOJIS[idx]} ${MOON_PHASE_NAMES[idx]}`;
  }
  return scheduleLabels[schedule] || schedule;
}

export default function RitualDetailScreen() {
  const { id, reschedule } = useLocalSearchParams<{ id: string; reschedule?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { rituals, categories, categoryColors, deities, deityColors, manifestations, updateRitual, deleteRitual, deleteFutureInSeries, deleteEntireSeries, stopSchedule, updateStatus, addRitual, deleteManifestationRecord } = useApp();

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editIntention, setEditIntention] = useState('');
  const [editTangibleOutcome, setEditTangibleOutcome] = useState('');
  const [editCategories, setEditCategories] = useState<string[]>([]);
  const [editCategory, setEditCategory] = useState(''); // Legacy support
  const [editDeities, setEditDeities] = useState<string[]>([]);
  const [editIngredients, setEditIngredients] = useState('');
  const [editScheduledDate, setEditScheduledDate] = useState<string | undefined>(undefined);
  const [editSchedule, setEditSchedule] = useState('');
  const [editScheduleDetail, setEditScheduleDetail] = useState<string | undefined>(undefined);
  const [editConsecutiveDays, setEditConsecutiveDays] = useState<number>(1);
  const [showEditDatePicker, setShowEditDatePicker] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(reschedule === '1');
  const [rescheduleDate, setRescheduleDate] = useState<string | undefined>(undefined);
  const [showMenu, setShowMenu] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { showAlert } = useAlert();
  const ritual = rituals.find(r => r.id === id);

  if (!ritual) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <SafeAreaView edges={['top']} style={{ flex: 1 }}>
          <StarField starCount={40} showShootingStar={false} />
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>Ritual not found</Text>
            <Pressable onPress={() => router.back()} style={styles.backLink}>
              <Text style={styles.backLinkText}>Go back</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // Handle both legacy (category) and new (categories) formats
  const categoryIds = ritual.categories && ritual.categories.length > 0 ? ritual.categories : (ritual.category ? [ritual.category] : []);
  const primaryCategoryId = categoryIds[0];
  const category = resolveCategory(primaryCategoryId, categories);
  const catColor = resolveCategoryColor(primaryCategoryId, categoryColors, categories);
  const allCategories = categoryIds.map(cid => resolveCategory(cid, categories)).filter(Boolean);
  // The asks this ritual is cast toward (series/group, its own, or open asks with the same words)
  const manif = findAskForRitual(ritual, manifestations);
  const allAsks = findAsksForRitual(ritual, manifestations);

  const computedStatus = getComputedStatus(ritual);
  const csColor = computedStatus === 'completed' ? theme.success
    : computedStatus === 'scheduled' ? theme.accent
    : computedStatus === 'overdue' ? theme.error : theme.warning;
  const csIcon = computedStatus === 'completed' ? 'check-circle' as const
    : computedStatus === 'scheduled' ? 'event' as const
    : computedStatus === 'overdue' ? 'error-outline' as const
    : 'notifications-active' as const;
  const csLabel = computedStatus === 'completed' ? 'Completed'
    : computedStatus === 'scheduled' ? 'Scheduled'
    : computedStatus === 'overdue' ? 'Overdue' : 'Approaching';
  const daysCount = ritual.scheduledDate ? getDaysUntilCount(ritual.scheduledDate) : null;
  const countdownLabel = daysCount !== null
    ? daysCount < -1 ? `${Math.abs(daysCount)} days overdue`
    : daysCount === -1 ? '1 day overdue'
    : daysCount === 0 ? 'Today'
    : daysCount === 1 ? 'Tomorrow'
    : `In ${daysCount} days`
    : null;

  // Series info
  const isPartOfSeries = Boolean(ritual.seriesId);
  const seriesCount = isPartOfSeries ? rituals.filter(r => r.seriesId === ritual.seriesId).length : 0;
  const futureInSeries = isPartOfSeries ? rituals.filter(r =>
    r.seriesId === ritual.seriesId &&
    r.status !== 'completed' &&
    r.scheduledDate &&
    new Date(r.scheduledDate).getTime() > new Date().getTime()
  ).length : 0;

  const startEditing = () => {
    if (!ritual) return;
    setEditName(ritual.name);
    setEditDescription(ritual.description);
    setEditIntention(ritual.intention);
    setEditTangibleOutcome(ritual.tangibleOutcome || '');
    const catIds = ritual.categories && ritual.categories.length > 0 ? ritual.categories : (ritual.category ? [ritual.category] : []);
    setEditCategories(catIds);
    setEditCategory(catIds[0] || ''); // Legacy support
    setEditDeities(ritual.deities || []);
    setEditIngredients(ritual.ingredients ? ritual.ingredients.join(',') : '');
    setEditScheduledDate(ritual.scheduledDate);
    setEditSchedule(ritual.schedule);
    setEditScheduleDetail(ritual.scheduleDetail);
    setEditConsecutiveDays(ritual.consecutiveDays || 1);
    setIsEditing(true);
    Haptics.selectionAsync();
  };

  const cancelEditing = () => {
    setIsEditing(false);
    Haptics.selectionAsync();
  };

  const saveEdits = async () => {
    if (!ritual || !editName.trim()) return;

    setIsSaving(true);
    try {
      const currentConsecutiveDays = ritual.consecutiveDays || 1;
      const newConsecutiveDays = editConsecutiveDays;

      updateRitual(ritual.id, {
        name: editName.trim(),
        description: editDescription.trim(),
        intention: editIntention.trim(),
        tangibleOutcome: editTangibleOutcome.trim(),
        categories: editCategories.length > 0 ? editCategories : [editCategory],
        deities: editDeities,
        ingredients: editIngredients.trim() ? editIngredients.split(',').map(i => i.trim()).filter(Boolean) : undefined,
        scheduledDate: editScheduledDate,
        schedule: editSchedule as Ritual['schedule'],
        scheduleDetail: editScheduleDetail,
        consecutiveDays: newConsecutiveDays,
      });

    // If extending a group ritual, create new rituals for the additional days
    if (ritual.groupId && newConsecutiveDays > currentConsecutiveDays && editScheduledDate) {
      const baseDate = new Date(editScheduledDate);
      const newRituals: Ritual[] = [];

      for (let i = currentConsecutiveDays; i < newConsecutiveDays; i++) {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + i);
        newRituals.push({
          ...ritual,
          id: ritual.id + '_g' + (i + 1),
          name: `${editName.trim()} — Day ${i + 1} of ${newConsecutiveDays}`,
          deities: editDeities,
          groupId: ritual.groupId,
          consecutiveDays: newConsecutiveDays,
          createdAt: new Date().toISOString(),
          timesPerformed: 0,
          journal: [],
          status: 'scheduled',
          scheduledDate: d.toISOString(),
        });
      }

      if (newRituals.length > 0) {
        rituals.push(...newRituals);
      }
    }

      setIsEditing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReschedule = () => {
    setShowRescheduleModal(true);
    setRescheduleDate(undefined);
  };

  const handleRescheduleConfirm = (picked?: string) => {
    const rescheduleDate = picked;
    if (!ritual || !rescheduleDate) return;

    // A night that hasn't been done yet simply moves; a finished one is cast again on the new night.
    if (getComputedStatus(ritual) !== 'completed') {
      updateRitual(ritual.id, { scheduledDate: rescheduleDate, status: 'scheduled' } as any);
      setShowRescheduleModal(false);
      setRescheduleDate(undefined);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }

    // Create a new ritual instance with the selected date
    const catIds = ritual.categories && ritual.categories.length > 0 ? ritual.categories : (ritual.category ? [ritual.category] : []);
    addRitual({
      name: ritual.name,
      categories: catIds,
      deities: ritual.deities || [],
      intention: ritual.intention,
      description: ritual.description,
      tangibleOutcome: ritual.tangibleOutcome,
      ingredients: ritual.ingredients,
      schedule: ritual.schedule,
      scheduleDetail: ritual.scheduleDetail,
      imageUrl: ritual.imageUrl,
      referenceImages: ritual.referenceImages,
      libraryId: ritual.libraryId,
      scheduledDate: rescheduleDate,
    });

    setShowRescheduleModal(false);
    setRescheduleDate(undefined);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const handleDelete = () => {
    // Helper function to show history choice dialog
    const showHistoryChoice = (onDeleteInstance: () => void, onDeleteWithHistory: () => void) => {
      showAlert(
        'How to Delete?',
        'Keep your practice history and journal entries, or delete everything?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Keep History', style: 'default', onPress: () => { deleteRitual(ritual.id, false); onDeleteInstance(); } },
          { text: 'Delete All', style: 'destructive', onPress: () => { deleteRitual(ritual.id, true); onDeleteWithHistory(); } },
        ]
      );
    };

    const groupSize = ritual.groupId ? rituals.filter(r => r.groupId === ritual.groupId).length : 0;

    if (ritual.groupId && groupSize > 1) {
      // Handle consecutive day group deletion
      const buttons: any[] = [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `This Day Only`,
          onPress: () => {
            showHistoryChoice(
              () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); router.back(); },
              () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); router.back(); }
            );
          }
        },
      ];

      buttons.push({
        text: `Entire ${groupSize}-Day Streak`,
        style: 'destructive',
        onPress: () => {
          const groupRituals = rituals.filter(r => r.groupId === ritual.groupId);
          showAlert(
            'Delete Entire Streak?',
            `Delete all ${groupSize} rituals in this consecutive-day streak and their history?`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Keep History',
                onPress: () => {
                  groupRituals.forEach(r => deleteRitual(r.id, false));
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                  router.back();
                }
              },
              {
                text: 'Delete All',
                style: 'destructive',
                onPress: () => {
                  groupRituals.forEach(r => deleteRitual(r.id, true));
                  // Explicitly delete all manifestations associated with this group
                  if (ritual.groupId) {
                    // Delete by group ID (new format)
                    const groupManif = manifestations.find(m => m.id === 'mf_group_' + ritual.groupId);
                    if (groupManif) deleteManifestationRecord(groupManif.id);
                    // Also delete any old-format manifestations for rituals in this group (backwards compatibility)
                    groupRituals.forEach(r => {
                      const oldManif = manifestations.find(m => m.id === 'mf_' + r.id);
                      if (oldManif) deleteManifestationRecord(oldManif.id);
                    });
                  }
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                  router.back();
                }
              },
            ]
          );
        },
      });

      showAlert(
        'Delete Ritual',
        `This is part of a ${groupSize}-day streak. What would you like to delete?`,
        buttons
      );
    } else if (isPartOfSeries) {
      const buttons: any[] = [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'This Only',
          onPress: () => {
            showHistoryChoice(
              () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); router.back(); },
              () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); router.back(); }
            );
          }
        },
      ];

      if (futureInSeries > 0 && ritual.scheduledDate) {
        buttons.push({
          text: `This & Future (${futureInSeries})`,
          style: 'destructive',
          onPress: () => {
            showAlert(
              'Delete Future Rituals?',
              `Delete this and ${futureInSeries - 1} future ritual${futureInSeries - 1 === 1 ? '' : 's'}. Keep or delete their history?`,
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Keep History',
                  onPress: () => {
                    // Delete future but preserve history
                    const futureRituals = rituals.filter(r =>
                      r.seriesId === ritual.seriesId &&
                      r.status !== 'completed' &&
                      r.scheduledDate &&
                      new Date(r.scheduledDate).getTime() >= new Date(ritual.scheduledDate || '').getTime()
                    );
                    futureRituals.forEach(r => deleteRitual(r.id, false));
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                    router.back();
                  }
                },
                {
                  text: 'Delete All',
                  style: 'destructive',
                  onPress: () => {
                    deleteFutureInSeries(ritual.seriesId!, ritual.scheduledDate!);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                    router.back();
                  }
                },
              ]
            );
          },
        });
      }

      showAlert(
        'Delete Ritual',
        `This is part of a ${getScheduleLabel(ritual.schedule, ritual.scheduleDetail)} series (${seriesCount} total). What would you like to delete?`,
        buttons
      );
    } else {
      showHistoryChoice(
        () => { router.back(); },
        () => { router.back(); }
      );
    }
  };

  const handleStopSchedule = () => {
    if (!ritual.seriesId) return;
    showAlert(
      'Stop Schedule',
      'This will remove all future scheduled occurrences of this ritual from today onward. Completed rituals and their journal entries will be preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop Schedule',
          style: 'destructive',
          onPress: () => {
            stopSchedule(ritual.seriesId!);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ]
    );
  };

  function getStatusStyle(status: string) {
    switch (status) {
      case 'brewing':  return { bg: theme.primary + '18', border: theme.primary, color: theme.primary, label: '🙏 Asked', icon: 'hourglass-top' as const };
      case 'stirring': return { bg: theme.primary + '18', border: theme.primary, color: theme.primary, label: '🙏 Asked', icon: 'eco' as const };
      case 'spilled':  return { bg: theme.success + '18', border: theme.success, color: theme.success, label: '\u2b50 Granted', icon: 'star' as const };
      default: return { bg: theme.surfaceLight, border: theme.border, color: theme.textMuted, label: 'Unknown', icon: 'help' as const };
    }
  }

  function getStatusLabel(s?: string) {
    switch (s) {
      case 'approaching': return { color: theme.warning, label: 'Approaching', icon: 'notifications-active' as const };
      case 'completed': return { color: theme.success, label: 'Completed', icon: 'check-circle' as const };
      default: return { color: theme.accent, label: 'Scheduled', icon: 'event' as const };
    }
  }

  const msStyle = getStatusLabel(ritual.status);

  // ─── Redesign: view mode ───────────────────────────────────────────────────
  const openMenu = () => { Haptics.selectionAsync(); setShowMenu(true); };
  // Close the sheet first, then run the action (some open their own dialog)
  const fromMenu = (fn: () => void) => () => { setShowMenu(false); setTimeout(fn, 220); };
  const menuRows: { icon: keyof typeof MaterialIcons.glyphMap; label: string; sub: string; onPress: () => void; danger?: boolean }[] = [
    { icon: 'edit', label: 'Edit ritual', sub: 'Name, intention, schedule, ingredients', onPress: fromMenu(startEditing) },
    { icon: 'event', label: 'Reschedule', sub: 'Move this night to another date', onPress: fromMenu(handleReschedule) },
    ...(computedStatus === 'completed' ? [{ icon: 'undo' as const, label: 'Mark as not done', sub: `Undo the ${ritual.lastPerformed ? shortDate(ritual.lastPerformed) : ''} completion`.replace('the  ', 'this '), onPress: fromMenu(() => { updateStatus(ritual.id, 'scheduled'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }) }] : []),
    ...(isPartOfSeries && futureInSeries > 0 ? [{ icon: 'event-busy' as const, label: 'Stop repeating', sub: `Clear the ${futureInSeries} night${futureInSeries === 1 ? '' : 's'} still ahead in this series`, onPress: fromMenu(handleStopSchedule) }] : []),
    ...(ritual.libraryId ? [{ icon: 'auto-stories' as const, label: 'Open in Library', sub: 'See this spell in your grimoire', onPress: fromMenu(() => router.push(`/library-ritual/${ritual.libraryId}` as any)) }] : []),
    { icon: 'delete-outline', label: 'Delete ritual', sub: `Rests in Recently Deleted for 30 days`, onPress: fromMenu(handleDelete), danger: true },
  ];

  const signCount = manif ? manif.results.filter(r => r.type === 'sign').length : 0;
  const when = ritual.scheduledDate ? nightOf(ritual.scheduledDate) : null;
  const whenPlanet = when ? dayPlanet(when) : null;
  const nextCap = !when ? null
    : computedStatus === 'completed' ? `Done · ${longDate(when)}`
    : computedStatus === 'overdue' ? `Slipped past · ${longDate(when)} · ${countdownLabel ?? ''}`
    : `Next · ${longDate(when)}${countdownLabel && countdownLabel !== 'Today' ? '' : ' · tonight'}`;

  const renderView = () => (
    <View>
      <Eyebrow dot={catColor} text={`${allCategories.map(c => c!.name).join(' · ') || 'Ritual'} · ${getScheduleLabel(ritual.schedule, ritual.scheduleDetail).replace(/^[^\p{L}]+/u, '')}`} />
      <Text style={[kit.title, { marginTop: 10 }]}>{ritual.name.replace(/\s*— Day \d+ of \d+/, '')}</Text>
      {ritual.intention ? <Text style={[kit.lede, { marginTop: 8 }]}>{ritual.intention}</Text> : null}
      {ritual.groupId ? (() => { const m = ritual.name.match(/— Day (\d+) of (\d+)/); return m ? <Text style={[kit.label, { marginTop: 10 }]}>DAY {m[1]} OF {m[2]}</Text> : null; })() : null}

      {when && whenPlanet ? (
        <View style={[kit.card, rv.nextCard, computedStatus === 'overdue' ? rv.nextLate : null]}>
          <View style={{ width: 64, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <PlanetVisual planetKey={whenPlanet.key} size={whenPlanet.key === 'saturn' ? 26 : 40} showGlow={false} />
            <View style={{ position: 'absolute', right: 0, bottom: 0 }}><Moon size={20} date={when} /></View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[rv.nextCap, computedStatus === 'overdue' ? { color: C.rose } : computedStatus === 'completed' ? { color: C.done } : null]} numberOfLines={1}>{nextCap?.toUpperCase()}</Text>
            <Text style={rv.nextTitle}>Day of {whenPlanet.name} · {phaseName(when).toLowerCase()}</Text>
            <Text style={rv.nextSub}>{moonDrift(when)}</Text>
          </View>
        </View>
      ) : null}

      {isPartOfSeries && futureInSeries > 0 ? (
        <Pressable style={rv.repeatNote} onPress={handleStopSchedule}>
          <MaterialIcons name="repeat" size={15} color={C.textMuted} />
          <Text style={rv.repeatText}>Repeats {getScheduleLabel(ritual.schedule, ritual.scheduleDetail).replace(/^[^\p{L}]+/u, '').toLowerCase()} · {futureInSeries} more ahead</Text>
          <Text style={rv.repeatStop}>Stop</Text>
        </Pressable>
      ) : null}

      <View style={rv.stats}>
        <View style={rv.stat}><Text style={rv.statVal}>{ritual.timesPerformed}</Text><Text style={rv.statLbl}>PERFORMED</Text></View>
        <View style={rv.statRule} />
        <View style={rv.stat}><Text style={rv.statVal}>{signCount}</Text><Text style={rv.statLbl}>SIGNS</Text></View>
        <View style={rv.statRule} />
        <View style={rv.stat}><Text style={rv.statVal}>{ritual.lastPerformed ? shortDate(ritual.lastPerformed) : '—'}</Text><Text style={rv.statLbl}>LAST DONE</Text></View>
      </View>

      {ritual.imageUrl ? <View style={{ alignItems: 'center', marginTop: 22 }}><ImageDisplay imageUri={ritual.imageUrl} size={220} /></View> : null}

      {allAsks.length > 0 ? (
        <>
          <Ornament label={allAsks.length === 1 ? 'The ask' : 'The asks'} style={rv.orn} />
          {allAsks.map(a => {
            const aSigns = a.results.filter(r => r.type === 'sign').length;
            return (
              <Pressable key={a.id} style={[kit.card, { paddingVertical: 16, marginBottom: 10 }]} onPress={() => router.push(`/manifestation/${a.id}`)}>
                <Text style={rv.askQuote}>“{a.intention}”</Text>
                <View style={rv.askLine}>
                  <View style={rv.askDash} />
                  {a.results.filter(r => r.type === 'sign').slice(0, 5).map((r, i, arr) => (
                    <View key={r.id} style={[rv.askTick, { left: `${(18 + (i + 1) * 64 / (arr.length + 1))}%` }]}><Spark size={8} color={C.goldPale} /></View>
                  ))}
                  {a.status === 'spilled' ? <Spark size={16} color={C.gold} /> : <Moon size={16} />}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                  <Text style={rv.askMeta}>Asked {shortDate(a.createdAt)} · {a.status === 'spilled' ? 'came to pass' : `${aSigns} sign${aSigns === 1 ? '' : 's'} so far`} · </Text>
                  <Text style={[rv.askMeta, { color: C.gold }]}>see the ask →</Text>
                </View>
              </Pressable>
            );
          })}
          {allAsks.some(a => a.status !== 'spilled') ? (
            <Pressable style={rv.inlineLink} onPress={() => router.push({ pathname: '/add-manifestation', params: { ritualId: ritual.id } })}>
              <Text style={rv.inlineLinkText}>+ Log a sign</Text>
            </Pressable>
          ) : null}
        </>
      ) : ritual.tangibleOutcome ? (
        <>
          <Ornament label="The ask" style={rv.orn} />
          <Text style={rv.askQuote}>“{ritual.tangibleOutcome}”</Text>
        </>
      ) : null}

      {ritual.description ? (
        <>
          <Ornament label="The working" style={rv.orn} />
          <StepsList value={ritual.description} bodyStyle={kit.body} />
        </>
      ) : null}

      {ritual.ingredients && ritual.ingredients.length > 0 ? (
        <>
          <Ornament label="You'll need" style={rv.orn} />
          {ritual.ingredients.map((item, i) => (
            <View key={i} style={[rv.need, i === 0 ? { borderTopWidth: 1 } : null]}>
              <View style={rv.needRing} />
              <Text style={rv.needText}>{item.charAt(0).toUpperCase() + item.slice(1)}</Text>
            </View>
          ))}
        </>
      ) : null}

      {ritual.referenceImages && ritual.referenceImages.length > 0 ? (
        <>
          <Ornament label="References" style={rv.orn} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {ritual.referenceImages.map((u, i) => <ImageDisplay key={i} imageUri={u} size={110} />)}
          </View>
        </>
      ) : null}

      {ritual.scheduledDate && computedStatus !== 'completed' ? (
        <>
          <Ornament label="Reminders" style={rv.orn} />
          <RitualReminderField
            value={ritual.reminderLeads}
            onChange={(v) => updateRitual(ritual.id, { reminderLeads: v })}
            scheduledDate={ritual.scheduledDate}
            status={ritual.status}
          />
        </>
      ) : null}

      <Ornament label="From your journal" style={rv.orn} />
      {ritual.journal.length === 0 ? (
        <View style={{ alignItems: 'flex-start', gap: 10 }}>
          <Text style={rv.emptyText}>Nothing written yet for this rite.</Text>
          <Pressable onPress={() => router.push({ pathname: '/log-ritual', params: { ritualId: ritual.id, mode: 'reflect' } })}>
            <Text style={rv.inlineLinkText}>+ Add a reflection</Text>
          </Pressable>
        </View>
      ) : [...ritual.journal].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((entry, i) => {
        const moods = entry.moods && entry.moods.length > 0 ? entry.moods : (entry.mood ? [entry.mood] : []);
        return (
          <Pressable key={entry.id} style={[rv.jRow, i === 0 ? { borderTopWidth: 1 } : null]}
            onPress={() => router.push({ pathname: '/journal-entry/[id]' as any, params: { id: entry.id, ritualId: ritual.id } })}>
            <View style={{ width: 30, alignItems: 'center' }}>
              <Text style={rv.jNum}>{new Date(entry.date).getDate()}</Text>
              <Moon size={14} date={nightOf(entry.date)} style={{ marginTop: 4 }} />
            </View>
            <View style={{ flex: 1 }}>
              {entry.notes ? <Text style={rv.jNotes} numberOfLines={3}>{entry.notes}</Text> : <Text style={rv.jNotes}>{shortDate(entry.date)}</Text>}
              {moods.length > 0 ? <Text style={rv.jMood}>{moods.join(', ')}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  const primaryAction = computedStatus === 'completed'
    ? { label: 'Reflect', onPress: () => router.push({ pathname: '/log-ritual', params: { ritualId: ritual.id, mode: 'reflect' } }) }
    : { label: 'Perform & log', onPress: () => router.push({ pathname: '/log-ritual', params: { ritualId: ritual.id, returnTo: '/(tabs)/rituals' } }) };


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
        left={<CircleBtn icon={isEditing ? 'close' : 'chevron-left'} onPress={isEditing ? cancelEditing : () => router.back()} label={isEditing ? 'Cancel editing' : 'Back'} />}
        title={isEditing ? 'Editing' : undefined}
        right={isEditing
          ? <Pressable onPress={saveEdits} disabled={!editName.trim()} style={[rv.saveBtn, !editName.trim() ? { opacity: 0.4 } : null]}><Text style={rv.saveText}>Save</Text></Pressable>
          : <CircleBtn icon="more-horiz" onPress={openMenu} label="More" />}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {isEditing ? (<>
        {/* Ritual Header - Now Uses Extracted Component */}
        <RitualHeader
          ritual={ritual}
          isEditing={isEditing}
          editName={editName}
          editCategories={editCategories}
          editDeities={editDeities}
          categories={categories}
          categoryColors={categoryColors}
          deities={deities}
          deityColors={deityColors}
          catColor={catColor}
          onEditName={setEditName}
          onEditCategories={setEditCategories}
          onEditDeities={setEditDeities}
        />

        {!isEditing && (
          <View style={styles.tagRow}>
            <View style={styles.tag}>
              <MaterialIcons name="schedule" size={12} color={theme.textSecondary} />
              <Text style={styles.tagText}>{getScheduleLabel(ritual.schedule, ritual.scheduleDetail)}</Text>
            </View>
            <View style={[styles.tag, { backgroundColor: msStyle.color + '20' }]}>
              <MaterialIcons name={msStyle.icon} size={12} color={msStyle.color} />
              <Text style={[styles.tagText, { color: msStyle.color }]}>{msStyle.label}</Text>
            </View>
            {(isPartOfSeries || Boolean(ritual.groupId)) ? (
              <View style={[styles.tag, { backgroundColor: theme.accent + '15' }]}>
                <MaterialIcons name="repeat" size={12} color={theme.accent} />
                <Text style={[styles.tagText, { color: theme.accent }]}>
                  {isPartOfSeries ? `Series (${seriesCount})` : `Group (${rituals.filter(r => r.groupId === ritual.groupId).length})`}
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Ritual Image */}
        {ritual.imageUrl ? (
          <View style={styles.imageSection}>
            <Text style={styles.imageSectionLabel}>RITUAL REFERENCE IMAGE</Text>
            <ImageDisplay imageUri={ritual.imageUrl} size={220} />
          </View>
        ) : null}

        {/* Status Bar */}
        <View style={[styles.statusBar, { borderLeftColor: csColor, backgroundColor: csColor + '08' }]}>
          <MaterialIcons name={csIcon} size={16} color={csColor} />
          <Text style={[styles.statusBarLabel, { color: csColor }]}>
            {csLabel}{ritual.scheduledDate
              ? ` · ${formatFullDate(ritual.scheduledDate)}`
              : ''}
          </Text>
          {(computedStatus === 'approaching' || computedStatus === 'overdue') && countdownLabel ? (
            <Text style={[styles.statusBarCountdown, { color: computedStatus === 'overdue' ? theme.error : theme.warning }]}>
              {countdownLabel}
            </Text>
          ) : null}
        </View>

        {/* Stop Schedule Banner (for series with future rituals) */}
        {isPartOfSeries && futureInSeries > 0 ? (
          <Pressable style={styles.stopBanner} onPress={handleStopSchedule}>
            <MaterialIcons name="stop-circle" size={18} color={theme.warning} />
            <View style={{ flex: 1 }}>
              <Text style={styles.stopBannerTitle}>Recurring {getScheduleLabel(ritual.schedule, ritual.scheduleDetail)} Schedule</Text>
              <Text style={styles.stopBannerSub}>{futureInSeries} future occurrence{futureInSeries !== 1 ? 's' : ''} remaining</Text>
            </View>
            <Text style={styles.stopBannerAction}>Stop</Text>
          </Pressable>
        ) : null}

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{ritual.timesPerformed}</Text>
            <Text style={styles.statLabel}>Performed</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{manif ? manif.results.length : 0}</Text>
            <Text style={styles.statLabel}>Results</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {ritual.lastPerformed ? formatShortDate(ritual.lastPerformed) : 'Never'}
            </Text>
            <Text style={styles.statLabel}>Last Done</Text>
          </View>
        </View>

         {/* Intention */}
        {isEditing ? (
          <View style={styles.editSection}>
            <Text style={styles.editFieldLabel}>Intention</Text>
            <TextInput style={[styles.editInput, styles.editTextArea]} value={editIntention} onChangeText={setEditIntention} placeholder="What is the purpose of this ritual?" placeholderTextColor={theme.textMuted} multiline textAlignVertical="top" />
          </View>
        ) : (
          <View style={styles.intentionCard}>
            <MaterialIcons name="auto-awesome" size={18} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.intentionLabel}>INTENTION</Text>
              <Text style={styles.intentionText}>{ritual.intention}</Text>
            </View>
          </View>
        )}

        {/* Tangible Outcome */}
        {isEditing ? (
          <View style={styles.editSection}>
            <Text style={styles.editFieldLabel}>Tangible Outcome</Text>
            <TextInput style={[styles.editInput, styles.editTextArea]} value={editTangibleOutcome} onChangeText={setEditTangibleOutcome} placeholder="What specific result are you asking for?" placeholderTextColor={theme.textMuted} multiline textAlignVertical="top" />
          </View>
        ) : ritual.tangibleOutcome ? (
          <View style={styles.outcomeCard}>
            <View style={styles.outcomeHeader}>
              <MaterialIcons name="flag" size={18} color={theme.primary} />
              <Text style={styles.outcomeLabel}>TANGIBLE OUTCOME</Text>
            </View>
            <Text style={styles.outcomeText}>{ritual.tangibleOutcome}</Text>
            {manif ? (
              <Pressable style={styles.outcomeManifLink}
                onPress={() => router.push({ pathname: '/add-manifestation', params: { ritualId: ritual.id } })}>
                {(() => {
                  const ss = getStatusStyle(manif.status);
                  return (
                    <>
                      <MaterialIcons name={ss.icon} size={14} color={ss.color} />
                      <Text style={[styles.outcomeManifText, { color: ss.color }]}>{ss.label}</Text>
                      {manif.status !== 'spilled' ? (
                        <Text style={styles.outcomeManifAction}>Log a Sign</Text>
                      ) : null}
                    </>
                  );
                })()}
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Description */}
        {isEditing ? (
          <View style={styles.editSection}>
            <Text style={styles.editFieldLabel}>Description</Text>
            <TextInput style={[styles.editInput, styles.editTextArea]} value={editDescription} onChangeText={setEditDescription} placeholder="Describe the ritual process..." placeholderTextColor={theme.textMuted} multiline textAlignVertical="top" />
          </View>
        ) : ritual.description ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>DESCRIPTION</Text>
            <Text style={styles.descriptionText}>{ritual.description}</Text>
          </View>
        ) : null}


        {/* Ingredients */}
{isEditing ? (
  <View style={styles.editSection}>
    <Text style={styles.editFieldLabel}>Ingredients & Tools</Text>
    <View>
      {editIngredients.split(',').map((ing, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
          <TextInput
            style={{ fontFamily: F.sans, flex: 1, backgroundColor: theme.surface, borderRadius: 10, padding: 12, fontSize: 15, color: theme.textPrimary, borderWidth: 1.5, borderColor: theme.primary + '30' }}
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
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: theme.primary + '10', borderRadius: 10, borderWidth: 1, borderColor: theme.primary + '30' }}
        onPress={() => {
          setEditIngredients(editIngredients.length > 0 ? editIngredients + ',' : '');
        }}
      >
        <MaterialIcons name="add-circle-outline" size={22} color={theme.primary} />
        <Text style={{ fontFamily: F.sansSemi, fontSize: 14, color: theme.primary, letterSpacing: 0.3 }}>Add Ingredient</Text>
      </Pressable>
    </View>
  </View>
) : null}

        {/* Reference Images */}
        {ritual.referenceImages && ritual.referenceImages.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>REFERENCE IMAGES</Text>
            <View style={styles.referenceImagesGrid}>
              {ritual.referenceImages.map((imgUrl, idx) => (
                <ImageDisplay key={idx} imageUri={imgUrl} size={120} />
              ))}
            </View>
          </View>
        ) : null}

        {/* Schedule Type */}
        {isEditing ? (
          <View style={styles.editSection}>
            <Text style={styles.editFieldLabel}>Schedule Type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {(['as_needed', 'daily', 'weekly', 'monthly', 'moon_phase'] as const).map(s => {
                const label = scheduleLabels[s];
                const isActive = editSchedule === s;
                return (
                  <Pressable
                    key={s}
                    style={[styles.editInput, { flex: 0, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: isActive ? theme.primary + '20' : theme.surface, borderColor: isActive ? theme.primary : theme.border }]}
                    onPress={() => { setEditSchedule(s); if (s !== 'moon_phase') setEditScheduleDetail(undefined); Haptics.selectionAsync(); }}
                  >
                    <Text style={{ fontFamily: F.sansSemi, fontSize: 13, color: isActive ? theme.primary : theme.textSecondary }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {editSchedule === 'moon_phase' && (
              <View style={{ marginTop: 10 }}>
                <Text style={[styles.editFieldLabel, { fontFamily: F.sans, fontSize: 11, marginBottom: 6 }]}>Moon Phase</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {MOON_PHASE_NAMES.map((name, idx) => {
                    const isActive = editScheduleDetail === String(idx);
                    return (
                      <Pressable
                        key={idx}
                        style={[styles.editInput, { flex: 0, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: isActive ? theme.primary + '20' : theme.surface, borderColor: isActive ? theme.primary : theme.border }]}
                        onPress={() => { setEditScheduleDetail(String(idx)); Haptics.selectionAsync(); }}
                      >
                        <Text style={{ fontFamily: F.sansSemi, fontSize: 12, color: isActive ? theme.primary : theme.textSecondary }}>{MOON_PHASE_EMOJIS[idx]} {name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        ) : null}

        {/* Scheduled Date */}
        {isEditing ? (
          <View style={styles.editSection}>
            <Text style={styles.editFieldLabel}>Scheduled Date</Text>
            <Pressable style={styles.editInput} onPress={() => setShowEditDatePicker(true)}>
              <Text style={{ fontFamily: F.sans, color: editScheduledDate ? theme.textPrimary : theme.textMuted, fontSize: 15 }}>
                {editScheduledDate
                  ? formatDateWithDayAndYear(editScheduledDate)
                  : 'No date set. Tap to add'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Consecutive Days */}
        {isEditing && ritual.groupId ? (
          <View style={styles.editSection}>
            <Text style={styles.editFieldLabel}>Duration (Days)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable
                style={[styles.editInput, { flex: 0, width: 60, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' }]}
                onPress={() => setEditConsecutiveDays(Math.max(1, editConsecutiveDays - 1))}
              >
                <MaterialIcons name="remove" size={20} color={theme.accent} />
              </Pressable>
              <Text style={{ fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, minWidth: 40, textAlign: 'center' }}>
                {editConsecutiveDays}
              </Text>
              <Pressable
                style={[styles.editInput, { flex: 0, width: 60, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' }]}
                onPress={() => setEditConsecutiveDays(editConsecutiveDays + 1)}
              >
                <MaterialIcons name="add" size={20} color={theme.accent} />
              </Pressable>
            </View>
            {editConsecutiveDays > (ritual.consecutiveDays || 1) && (
              <Text style={{ fontFamily: F.sans, fontSize: 12, color: theme.success, marginTop: 8 }}>
                Will add {editConsecutiveDays - (ritual.consecutiveDays || 1)} new day(s)
              </Text>
            )}
          </View>
        ) : null}

        <Modal visible={showEditDatePicker} transparent animationType="slide">
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }} onPress={() => setShowEditDatePicker(false)}>
            <Pressable style={{ backgroundColor: theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32, maxHeight: '80%' }} onPress={() => {}}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                <Text style={{ fontFamily: F.sansSemi, fontSize: 17, color: theme.textPrimary }}>Select Date</Text>
                <Pressable onPress={() => setShowEditDatePicker(false)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: theme.surfaceLight, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialIcons name="close" size={22} color={theme.textPrimary} />
                </Pressable>
              </View>
              <ScrollView style={{ paddingHorizontal: 16, paddingVertical: 16 }} showsVerticalScrollIndicator={false}>
                <SimpleDatePicker
                  selectedDate={editScheduledDate ? new Date(editScheduledDate) : new Date()}
                  onSelectDate={(date) => {
                    setEditScheduledDate(date.toISOString());
                    setShowEditDatePicker(false);
                    Haptics.selectionAsync();
                  }}
                  minDate={(() => { const d = new Date(); d.setDate(d.getDate() - 30); return d; })()}
                  maxDate={(() => { const d = new Date(); d.setDate(d.getDate() + 90); return d; })()}
                />
                {editScheduledDate ? (
                  <Pressable
                    style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, marginTop: 12, borderRadius: theme.radius.md, backgroundColor: theme.error + '10', borderWidth: 1, borderColor: theme.error + '30' }}
                    onPress={() => { setEditScheduledDate(undefined); setShowEditDatePicker(false); }}
                  >
                    <MaterialIcons name="close" size={18} color={theme.error} />
                    <Text style={{ fontFamily: F.sansSemi, fontSize: 14, color: theme.error, marginLeft: 10 }}>Remove date</Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Ingredients (view mode) */}
        {!isEditing && ritual.ingredients && ritual.ingredients.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>INGREDIENTS & TOOLS</Text>
            <View style={styles.ingredientsList}>
              {ritual.ingredients.map((item, i) => (
                <View key={i} style={styles.ingredientItem}>
                  <View style={styles.ingredientDot} />
                  <Text style={styles.ingredientText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Manifestation Section */}
        {manif ? (
          <View style={[styles.section, { marginTop: 8 }]}>
            <View style={styles.manifHeader}>
              <Text style={styles.sectionLabel}>MANIFESTATION</Text>
              {(() => {
                const ss = getStatusStyle(manif.status);
                return (
                  <View style={[styles.manifStatusBadge, { backgroundColor: ss.bg, borderColor: ss.border }]}>
                    <MaterialIcons name={ss.icon} size={12} color={ss.color} />
                    <Text style={[styles.manifStatusText, { color: ss.color }]}>{ss.label}</Text>
                  </View>
                );
              })()}
            </View>

            <View style={styles.manifIntentionBox}>
              <Text style={styles.manifIntention}>{manif.intention}</Text>
            </View>

            {manif.results.length > 0 ? (
              <View style={styles.manifResultsList}>
                {manif.results.map(r => (
                  <View key={r.id} style={[styles.manifResult, { borderLeftColor: r.type === 'manifested' ? theme.success : '#4EA8DE' }]}>
                    <View style={styles.manifResultHeader}>
                      <Text style={[styles.manifResultType, { color: r.type === 'manifested' ? theme.success : '#4EA8DE' }]}>
                        {r.type === 'manifested' ? '⭐ Granted' : `${r.signType ? { dream: '🌙', omen: '🦅', encounter: '👁️', symbol: '✦', number: '🔢', synchronicity: '✨' }[r.signType] ?? '✦' : '✦'} Sign`}
                      </Text>
                      <Text style={styles.manifResultDate}>
                        {formatShortDate(r.date)}
                      </Text>
                    </View>
                    <Text style={styles.manifResultNote}>{r.note}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {manif.status !== 'spilled' ? (
              <Pressable style={styles.addManifestBtn} onPress={() => router.push({ pathname: '/add-manifestation', params: { ritualId: ritual.id } })}>
                <MaterialIcons name="add-circle-outline" size={16} color={theme.success} />
                <Text style={styles.addManifestText}>Log a Sign</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Journal Section */}
        <View style={[styles.section, { marginTop: 8 }]}>
          <View style={styles.journalHeader}>
            <Text style={styles.sectionLabel}>JOURNAL</Text>
            <Text style={styles.journalCount}>{ritual.journal.length} {ritual.journal.length === 1 ? 'entry' : 'entries'}</Text>
          </View>

          {ritual.journal.length === 0 ? (
            <View style={styles.emptyJournal}>
              <Image source={require('../../assets/images/journal-empty.png')} style={{ width: 100, height: 100, marginBottom: 12 }} contentFit="contain" />
              <Text style={styles.emptyJournalText}>No journal entries yet</Text>
              <Pressable
                onPress={() => router.push({ pathname: '/log-ritual', params: { ritualId: ritual.id, mode: 'reflect' } })}
                style={styles.reflectEmptyBtn}
              >
                <MaterialIcons name="edit-note" size={16} color={theme.primary} />
                <Text style={styles.reflectEmptyBtnText}>Add a Reflection</Text>
              </Pressable>
            </View>
          ) : (
            ritual.journal.map((entry) => (
              <Pressable
                key={entry.id}
                style={[styles.journalEntry, { borderLeftColor: catColor + '90' }]}
                onPress={() => router.push({ pathname: '/journal-entry/[id]' as any, params: { id: entry.id, ritualId: ritual.id } })}
              >
                <View style={styles.journalEntryHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.journalDate}>
                      {formatDateWithLongDay(entry.date)}
                    </Text>
                    {entry.cosmicContext ? (
                      <Text style={styles.journalCosmic}>{entry.cosmicContext}</Text>
                    ) : null}
                  </View>
                  {/* Display all moods, or fallback to single mood for legacy entries */}
                  <View style={styles.moodBadges}>
                    {(entry.moods && entry.moods.length > 0 ? entry.moods : (entry.mood ? [entry.mood] : [])).map((m, idx) => (
                      <View key={idx} style={[styles.moodBadge, { backgroundColor: catColor + '18' }]}>
                        <Text style={[styles.moodText, { color: catColor }]}>{m}</Text>
                      </View>
                    ))}
                  </View>
                  <MaterialIcons name="chevron-right" size={18} color={theme.textMuted} style={{ marginLeft: 4 }} />
                </View>
                {entry.notes ? <Text style={styles.journalNotes} numberOfLines={3}>{entry.notes}</Text> : null}
              </Pressable>
            ))
          )}
        </View>
        </>) : renderView()}
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Ritual actions sheet */}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <Pressable style={ms.scrim} onPress={() => setShowMenu(false)}>
          <Pressable style={[ms.sheet, { paddingBottom: insets.bottom + 22 }]} onPress={() => {}}>
            <View style={ms.handle} />
            <View style={ms.head}>
              <View style={[ms.headDot, { backgroundColor: catColor }]} />
              <Text style={ms.headName} numberOfLines={1}>{ritual.name}</Text>
              {computedStatus === 'completed' && ritual.lastPerformed ? <Text style={ms.headMeta}>Done · {shortDate(ritual.lastPerformed)}</Text>
                : ritual.scheduledDate ? <Text style={ms.headMeta}>{shortDate(ritual.scheduledDate)}</Text> : null}
            </View>
            {menuRows.map((r, i) => (
              <Pressable key={r.label} onPress={r.onPress} style={({ pressed }) => [ms.row, i > 0 ? ms.rowLine : null, pressed ? { opacity: 0.7 } : null]}>
                <View style={[ms.rowIcon, r.danger ? { borderColor: 'rgba(232,160,172,0.3)' } : null]}>
                  <MaterialIcons name={r.icon} size={19} color={r.danger ? C.rose : C.lavender} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[ms.rowLabel, r.danger ? { color: C.rose } : null]}>{r.label}</Text>
                  <Text style={ms.rowSub} numberOfLines={1}>{r.sub}</Text>
                </View>
              </Pressable>
            ))}
            <Pressable onPress={() => setShowMenu(false)} style={ms.cancel}><Text style={ms.cancelText}>Cancel</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Reschedule sheet */}
      <RescheduleSheet
        visible={showRescheduleModal}
        ritualName={ritual.name.replace(/\s*— Day \d+ of \d+/, '')}
        hint={[resolveCategory(primaryCategoryId, categories)?.name, ritual.name, ritual.intention, ritual.tangibleOutcome].filter(Boolean).join(' ')}
        kindLabel={(() => { const n = (resolveCategory(primaryCategoryId, categories)?.name || '').toLowerCase(); return n && n !== 'general' ? n : 'this working'; })()}
        scheduledDate={computedStatus === 'completed' ? (ritual.lastPerformed || ritual.scheduledDate) : ritual.scheduledDate}
        overdue={computedStatus === 'overdue'}
        done={computedStatus === 'completed'}
        onClose={() => setShowRescheduleModal(false)}
        onConfirm={(d) => handleRescheduleConfirm(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString())}
      />

      {!isEditing ? (
        <View style={[kit.footer, { position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 12 }]}>
          <GhostBtn label="Reschedule" onPress={handleReschedule} icon={<MaterialIcons name="event" size={17} color={C.text} />} style={{ paddingHorizontal: 18 }} />
          <PrimaryBtn label={primaryAction.label} onPress={primaryAction.onPress} style={{ flex: 1 }} />
        </View>
      ) : null}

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
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { fontFamily: F.sans, fontSize: 18, color: theme.textSecondary, marginBottom: 16 },
  backLink: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: theme.surface, borderRadius: theme.radius.md },
  backLinkText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.primary },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerEditTitle: { fontFamily: F.sansSemi, fontSize: 16, color: theme.textSecondary, marginLeft: 4 },
  saveEditBtn: { backgroundColor: theme.success, borderRadius: 22 },
  ritualHeader: { alignItems: 'center', paddingBottom: 20, paddingTop: 8 },
  categoryRing: { width: 88, height: 88, borderRadius: 44, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  categoryBadge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  ritualName: { fontFamily: F.display, fontSize: 30, color: theme.textPrimary, textAlign: 'center', marginBottom: 10, lineHeight: 37 },
  nameSeparator: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, width: '60%' },
  nameSeparatorLine: { flex: 1, height: 1 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, backgroundColor: theme.surfaceLight },
  tagText: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textSecondary },

  imageSection: { alignItems: 'center', marginBottom: 20, marginHorizontal: 16 },
  imageSectionLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, letterSpacing: 1, marginBottom: 12, textAlign: 'center' },

  statusBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10,
    marginBottom: 16,
  },
  statusBarLabel: { fontFamily: F.sansSemi, flex: 1, fontSize: 13 },
  statusBarCountdown: { fontFamily: F.sansSemi, fontSize: 12 },

  // Stop Schedule Banner
  stopBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.warning + '0A', borderWidth: 1, borderColor: theme.warning + '30',
    borderRadius: theme.radius.md, padding: 14, marginBottom: 16,
  },
  stopBannerTitle: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textPrimary },
  stopBannerSub: { fontFamily: F.sans, fontSize: 11, color: theme.textSecondary, marginTop: 1 },
  stopBannerAction: { fontFamily: F.sansSemi, fontSize: 13, color: theme.warning },

  statsRow: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 18, marginBottom: 20, ...theme.shadows.card },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, marginBottom: 4 },
  statLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, textTransform: 'uppercase' as const, letterSpacing: 0.5 },
  statDivider: { width: 1, backgroundColor: theme.border, marginVertical: 4 },

  outcomeCard: { backgroundColor: theme.success + '10', borderRadius: theme.radius.md, padding: 16, marginBottom: 20, borderLeftWidth: 3, borderLeftColor: theme.success },
  outcomeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  outcomeLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.success, letterSpacing: 1 },
  outcomeText: { fontFamily: F.sansMedium, fontSize: 14, color: theme.textPrimary, lineHeight: 20, marginBottom: 10 },
  outcomeManifLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.border + '40' },
  outcomeManifText: { fontFamily: F.sansSemi, fontSize: 12 },
  outcomeManifAction: { fontFamily: F.sansSemi, marginLeft: 'auto', fontSize: 12, color: theme.primary },

  section: { marginBottom: 20, marginHorizontal: 16 },
  sectionTitle: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, marginBottom: 10 },
  descriptionText: { fontFamily: F.sans, fontSize: 15, color: theme.textSecondary, lineHeight: 22 },
  referenceImagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  intentionCard: { flexDirection: 'row', gap: 12, backgroundColor: theme.primary + '10', borderRadius: theme.radius.md, padding: 16, marginBottom: 20, borderLeftWidth: 3, borderLeftColor: theme.primary },
  intentionLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.primary, letterSpacing: 1, marginBottom: 4 },
  intentionText: { fontFamily: F.displayItalic, fontSize: 16, color: theme.textPrimary, lineHeight: 22 },
  ingredientsList: { backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 16, gap: 10, ...theme.shadows.card },
  ingredientItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ingredientDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.accent },
  ingredientText: { fontFamily: F.sansMedium, fontSize: 14, color: theme.textSecondary },

  // Edit mode
  editSection: { marginBottom: 16 },
  editFieldLabel: { fontFamily: F.sansSemi, fontSize: 11, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 4 },
  editInput: { fontFamily: F.sans, backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 14, fontSize: 15, color: theme.textPrimary, borderWidth: 1.5, borderColor: theme.primary + '30' },
  editTextArea: { minHeight: 80, paddingTop: 14, lineHeight: 21 },
  editHint: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted, marginTop: 4 },
  editCatScroll: { marginBottom: 12 },
  editCatRow: { gap: 8, paddingVertical: 4 },
  editCatChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border },
  editCatChipText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textMuted },
  editCatHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  editCatCounter: { fontFamily: F.sansSemi, fontSize: 12, color: theme.textMuted },
  editCatIconWrapper: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  editCatCheck: { position: 'absolute', bottom: -4, right: -4, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },

  manifHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  manifStatusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1 },
  manifStatusText: { fontFamily: F.sansSemi, fontSize: 11 },
  manifIntentionBox: { backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 16, marginBottom: 12, borderLeftWidth: 3, borderLeftColor: theme.primary, ...theme.shadows.card },
  manifIntention: { fontFamily: F.displayItalic, fontSize: 16, color: theme.textPrimary, lineHeight: 22 },
  manifResultsList: { gap: 8, marginBottom: 12 },
  manifResult: { backgroundColor: theme.surfaceLight, borderLeftWidth: 2, paddingHorizontal: 12, paddingVertical: 10, borderTopRightRadius: 8, borderBottomRightRadius: 8 },
  manifResultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  manifResultType: { fontFamily: F.sansSemi, fontSize: 11, letterSpacing: 0.5 },
  manifResultDate: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted },
  manifResultNote: { fontFamily: F.sans, fontSize: 13, color: theme.textPrimary, lineHeight: 19 },
  addManifestBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderWidth: 1, borderColor: theme.success + '40', borderRadius: theme.radius.md, backgroundColor: theme.success + '08' },
  addManifestText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.success },

  sectionLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, letterSpacing: 1.2, textTransform: 'uppercase' as const, marginBottom: 10 },

  journalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  journalCount: { fontFamily: F.sans, fontSize: 13, color: theme.textMuted },
  emptyJournal: { alignItems: 'center', paddingVertical: 24, backgroundColor: theme.surface, borderRadius: theme.radius.md },
  emptyJournalText: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary, marginBottom: 4 },
  emptyJournalSub: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textSecondary },
  journalEntry: { backgroundColor: theme.surface, borderRadius: theme.radius.md, padding: 16, marginBottom: 10, borderLeftWidth: 3, ...theme.shadows.card },
  journalEntryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  journalDate: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textSecondary },
  journalCosmic: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted, marginTop: 3 },
  moodBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' },
  moodBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  moodText: { fontFamily: F.sansSemi, fontSize: 11 },
  journalNotes: { fontFamily: F.display, fontSize: 16, color: theme.textPrimary, lineHeight: 22, marginTop: 8 },

  reflectEmptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: theme.primary + '40', backgroundColor: theme.primary + '10' },
  reflectEmptyBtnText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.primary },

  floatingContainer: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 10 },
  manifestButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.success, paddingVertical: 16, borderRadius: theme.radius.lg, ...theme.shadows.elevated },
  manifestButtonText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.background },
  reflectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: theme.primary + '12', paddingVertical: 16,
    borderRadius: theme.radius.lg, borderWidth: 1.5, borderColor: theme.primary + '30',
    ...theme.shadows.elevated,
  },
  reflectBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.primary },
  completeRitualBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.primary, paddingVertical: 16, borderRadius: theme.radius.lg,
    ...theme.shadows.elevated,
  },
  completeRitualBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.background, letterSpacing: 0.3 },
});

const rv = StyleSheet.create({
  saveBtn: { backgroundColor: C.lavender, borderRadius: 999, paddingHorizontal: 18, height: 40, justifyContent: 'center' },
  saveText: { fontFamily: F.sansSemi, fontSize: 14, color: C.ink },
  nextCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, paddingVertical: 14 },
  nextLate: { borderColor: 'rgba(232,160,172,0.4)' },
  nextCap: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.5, color: C.goldDeep },
  nextTitle: { fontFamily: F.display, fontSize: 19, color: C.textStrong, marginTop: 3 },
  nextSub: { fontFamily: F.displayItalic, fontSize: 14.5, color: C.textSoft, marginTop: 1 },
  repeatNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingHorizontal: 4 },
  repeatText: { flex: 1, fontFamily: F.sans, fontSize: 12.5, color: C.textMuted },
  repeatStop: { fontFamily: F.sansMedium, fontSize: 12.5, color: C.rose },
  stats: { flexDirection: 'row', alignItems: 'center', marginTop: 22, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.hair },
  stat: { flex: 1, alignItems: 'center' },
  statRule: { width: 1, height: 34, backgroundColor: C.hair },
  statVal: { fontFamily: F.display, fontSize: 28, color: C.textStrong, fontVariant: ['lining-nums'] },
  statLbl: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.4, color: C.cap, marginTop: 2 },
  orn: { marginTop: 30, marginBottom: 14 },
  askQuote: { fontFamily: F.displayItalic, fontSize: 22, lineHeight: 28, color: C.textStrong },
  askLine: { flexDirection: 'row', alignItems: 'center', height: 22, marginTop: 12, marginBottom: 8 },
  askDash: { flex: 1, height: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(239,228,242,0.3)', marginRight: 6 },
  askTick: { position: 'absolute', top: 7 },
  askMeta: { fontFamily: F.sans, fontSize: 12.5, color: C.textMuted },
  inlineLink: { marginTop: 10, alignSelf: 'flex-start' },
  inlineLinkText: { fontFamily: F.sansMedium, fontSize: 13.5, color: C.gold },
  need: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, borderBottomWidth: 1, borderColor: C.hair },
  needRing: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.3, borderColor: C.textSoft },
  needText: { fontFamily: F.display, fontSize: 19, color: C.textStrong },
  jRow: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.hair },
  jNum: { fontFamily: F.display, fontSize: 22, color: C.textStrong },
  jNotes: { fontFamily: F.display, fontSize: 16.5, lineHeight: 23, color: C.text },
  jMood: { fontFamily: F.displayItalic, fontSize: 15, color: C.textSoft, marginTop: 4 },
  emptyText: { fontFamily: F.displayItalic, fontSize: 17, color: C.textMuted },
});

const ms = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(12,5,28,0.62)', justifyContent: 'flex-end' },
  sheet: { paddingTop: 12, paddingHorizontal: 20, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: 'rgba(239,228,242,0.14)', backgroundColor: '#27144C' },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(239,228,242,0.25)', alignSelf: 'center', marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingBottom: 12 },
  headDot: { width: 8, height: 8, borderRadius: 4 },
  headName: { flex: 1, fontFamily: F.display, fontSize: 22, color: C.textStrong },
  headMeta: { fontFamily: F.sans, fontSize: 11, color: C.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 4 },
  rowLine: { borderTopWidth: 1, borderTopColor: 'rgba(239,228,242,0.08)' },
  rowIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(239,228,242,0.12)', backgroundColor: 'rgba(239,228,242,0.04)' },
  rowLabel: { fontFamily: F.display, fontSize: 20, lineHeight: 23, color: C.text },
  rowSub: { fontFamily: F.sans, fontSize: 12, color: C.textMuted, marginTop: 2 },
  cancel: { height: 50, marginTop: 12, borderRadius: 25, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(239,228,242,0.16)', backgroundColor: 'rgba(239,228,242,0.04)' },
  cancelText: { fontFamily: F.sans, fontSize: 14, color: C.text },
});
