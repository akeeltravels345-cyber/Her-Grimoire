import React, { useState } from 'react';
import { nextOpenDate } from '../../services/recurrence';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../../constants/theme';
import { useApp } from '../../contexts/AppContext';
import StarField from '../../components/StarField';
import ProgressBar from '../../components/ProgressBar';
import ImageDisplay from '../../components/ImageDisplay';
import SpilledExplanationModal from '../../components/SpilledExplanationModal';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { DetailPageSkeleton } from '../../components/LoadingSkeleton';
import { formatFullDateWithDay } from '../../utils/dateHelpers';
import { resolveCategoryColor } from '../../utils/categoryHelpers';
import { F, C, Moon, Spark, Ornament } from '../../components/rd';
import { TopBar, CircleBtn, GhostBtn, GoldBtn, SignGlyph, SIGN_LABEL, SIGN_COLOR, nightOf, nightsBetween, shortDate, longDate, phaseName } from '../../components/rd/kit';
import Svg, { Path } from 'react-native-svg';
import { useAlert } from '@/template';

const SIGN_TYPE_LABELS: Record<string, string> = {
  dream: '🌙 Dream',
  omen: '🦅 Omen',
  encounter: '👁️ Encounter',
  symbol: '◆ Symbol',
  number: '🔢 Repeated Number',
  synchronicity: '✨ Synchronicity',
};

const STATUS_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  brewing: { label: 'Asked', emoji: '🙏', color: '#8878A8' },
  stirring: { label: 'Asked', emoji: '🙏', color: '#8878A8' },
  spilled: { label: 'Granted', emoji: '⭐', color: '#7ED4A8' },
};

export default function ManifestationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { manifestations, rituals, categories, categoryColors, deleteManifestationResult } =
    useApp();

  const manifestation = manifestations.find(
    (m) => m.id === id || m.ritualId === id || m.id === 'mf_series_' + id || m.id === 'mf_group_' + id
  );

  const ritual = manifestation
    ? rituals.find((r) => r.id === manifestation.ritualId)
    : null;

  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSpilledExplanation, setShowSpilledExplanation] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [arcW, setArcW] = useState(0);
  const { showAlert } = useAlert();
  const [isSaving, setIsSaving] = useState(false);

  if (!manifestation) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <SafeAreaView edges={['top']} style={{ flex: 1 }}>
          <StarField starCount={40} showShootingStar={false} />
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>Manifestation not found</Text>
            <Pressable onPress={() => router.back()} style={styles.backLink}>
              <Text style={styles.backLinkText}>Go back</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // Calculate progress: total results as an indicator of progress towards manifestation
  // Brewing = 0%, Stirring = 50%, Spilled = 100%
  const getProgressFromStatus = () => {
    if (manifestation.status === 'spilled') return 1;
    if (manifestation.status === 'stirring') return 0.5 + (manifestation.results.length * 0.01);
    return Math.min(0.4, manifestation.results.length * 0.05);
  };

  const progress = getProgressFromStatus();
  const statusInfo = STATUS_LABELS[manifestation.status];

  const handleDeleteResult = (resultId: string) => {
    Haptics.selectionAsync();
    setSelectedResultId(resultId);
    setShowDeleteModal(true);
  };

  const confirmDeleteResult = async () => {
    if (!selectedResultId) return;
    setIsLoading(true);
    try {
      deleteManifestationResult(manifestation.id, selectedResultId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowDeleteModal(false);
      setSelectedResultId(null);
    } finally {
      setIsLoading(false);
    }
  };

  const categoryColorList = manifestation.categories.map(
    (cat) => resolveCategoryColor(cat, categoryColors, categories, theme.primary)
  );

  // ─── Redesign helpers ──────────────────────────────────────────────────────
  const granted = manifestation.status === 'spilled';
  const passedAt = manifestation.cameToPassAt || [...manifestation.results].reverse().find(r => r.type === 'manifested')?.date;
  const endAt = granted && passedAt ? new Date(passedAt) : new Date();
  const nights = nightsBetween(manifestation.createdAt, endAt);
  const signs = manifestation.results.filter(r => r.type === 'sign');
  const catId = manifestation.categories?.[0] || manifestation.category || '';
  const catName = categories.find(c => c.id === catId)?.name;
  const catColor = resolveCategoryColor(catId, categoryColors, categories);
  const nextTendingAny = nextOpenDate(rituals.filter(r => r.id === manifestation.ritualId || (ritual?.libraryId && r.libraryId === ritual.libraryId) || r.name === manifestation.ritualName));
  const nextTending = nextTendingAny && new Date(nextTendingAny) >= new Date(new Date().toDateString()) ? nextTendingAny : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <StarField starCount={40} showShootingStar={false} />

        <TopBar
          left={<CircleBtn icon="chevron-left" onPress={() => router.back()} label="Back" />}
          right={<CircleBtn icon="more-horiz" label="More" onPress={() => showAlert(manifestation.intention, undefined, [
            { text: 'Cancel', style: 'cancel' },
            ...(ritual ? [{ text: 'Open the ritual', onPress: () => router.push(`/ritual/${ritual.id}`) }] : []),
            { text: 'What "came to pass" means', onPress: () => setShowSpilledExplanation(true) },
          ])} />}
        />
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Arc: asked moon → signs → tonight (or the night it came to pass) */}
          <View style={av.arc} onLayout={e => setArcW(e.nativeEvent.layout.width)}>
            {arcW > 0 ? (() => {
              const A = { x: 62, y: 150 }, B = { x: arcW - 82, y: 80 }, Cp = { x: arcW * 0.5, y: 0 };
              const pt = (t: number) => ({ x: (1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * Cp.x + t * t * B.x, y: (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * Cp.y + t * t * B.y });
              const start = new Date(manifestation.createdAt).getTime();
              const span = Math.max(1, endAt.getTime() - start);
              return (
                <>
                  <Svg width={arcW} height={230} style={{ position: 'absolute' }}>
                    <Path d={`M${A.x} ${A.y} Q${Cp.x} ${Cp.y} ${B.x} ${B.y}`} stroke={granted ? C.gold : 'rgba(239,228,242,0.45)'} strokeWidth={granted ? 1.6 : 1.2} strokeDasharray={granted ? undefined : '3 6'} fill="none" />
                  </Svg>
                  <View style={{ position: 'absolute', left: A.x - 50, top: A.y - 50 }}><Moon size={100} hero date={nightOf(manifestation.createdAt)} /></View>
                  <Text style={[av.arcLbl, { left: A.x - 60, top: A.y + 58, width: 120 }]}>{shortDate(manifestation.createdAt)} · asked</Text>
                  {granted ? (
                    <View style={{ position: 'absolute', left: B.x - 28, top: B.y - 28 }}><Spark size={56} color={C.gold} /></View>
                  ) : (
                    <View style={{ position: 'absolute', left: B.x - 75, top: B.y - 75 }}><Moon size={150} hero date={nightOf(endAt)} /></View>
                  )}
                  {signs.map(r => {
                    const t = Math.min(0.68, Math.max(0.22, (new Date(r.date).getTime() - start) / span));
                    const p = pt(t);
                    return <View key={r.id} style={{ position: 'absolute', left: p.x - 17, top: p.y - 17 }}><SignGlyph type={r.signType} size={34} /></View>;
                  })}
                  <Text style={[av.arcLbl, { left: B.x - 60, top: B.y + (granted ? 36 : 82), width: 120, color: granted ? C.gold : C.textSoft }]}>{granted ? `came to pass ${shortDate(endAt)}` : 'tonight'}</Text>
                </>
              );
            })() : null}
          </View>

          <Text style={av.caption}>{nights} NIGHT{nights === 1 ? '' : 'S'} · {phaseName(nightOf(manifestation.createdAt)).toUpperCase()} → {phaseName(nightOf(endAt)).toUpperCase()}</Text>
          <Text style={av.quoteMark}>“</Text>
          <Text style={av.intent}>{manifestation.intention}</Text>
          <Text style={av.from}>
            from {manifestation.ritualName}{catName ? <Text style={{ color: catColor }}> · {catName}</Text> : null}
          </Text>

          <Ornament label="Signs & whispers" style={{ marginTop: 34, marginBottom: 14 }} />
          {manifestation.results.length === 0 ? (
            <Text style={av.empty}>The veil is still. When something stirs (a dream, a number, a stranger's words), log it here.</Text>
          ) : [...manifestation.results].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(r => {
            const passed = r.type === 'manifested';
            const t = r.signType || 'symbol';
            const col = passed ? C.gold : (SIGN_COLOR[t] || C.lavender);
            return (
              <Pressable key={r.id} onLongPress={() => handleDeleteResult(r.id)} delayLongPress={450}
                style={[av.sign, { borderColor: col + '55' }, passed ? { backgroundColor: 'rgba(227,201,138,0.08)' } : null]}>
                {passed ? <View style={av.passIcon}><Spark size={20} color={C.gold} /></View> : <SignGlyph type={t} size={42} />}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[av.signType, { color: col }]}>{passed ? 'CAME TO PASS' : (SIGN_LABEL[t] || 'Sign').toUpperCase()}</Text>
                    <View style={{ flex: 1 }} />
                    <View style={av.dateChip}><Moon size={12} date={nightOf(r.date)} /><Text style={av.dateChipText}>{shortDate(r.date)}</Text></View>
                  </View>
                  <Text style={av.signNote}>{r.note}</Text>
                  {r.imageUrl ? <View style={{ marginTop: 10 }}><ImageDisplay imageUri={r.imageUrl} size={140} /></View> : null}
                </View>
              </Pressable>
            );
          })}
          {manifestation.results.length > 0 ? <Text style={av.hint}>Press and hold a sign to remove it.</Text> : null}

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
            <GhostBtn label="+ Log a sign" style={{ flex: granted ? 1 : 0.9 }} onPress={() => { Haptics.selectionAsync(); router.push({ pathname: '/add-manifestation', params: { ritualId: manifestation.ritualId, manifestationId: manifestation.id } }); }} />
            {!granted ? (
              <GoldBtn label="It came to pass" style={{ flex: 1.1 }} icon={<MaterialIcons name="star-outline" size={18} color={C.goldPale} />}
                onPress={() => { Haptics.selectionAsync(); router.push({ pathname: '/add-manifestation', params: { ritualId: manifestation.ritualId, manifestationId: manifestation.id, mode: 'spill' } }); }} />
            ) : null}
          </View>
          {nextTending ? (
            <Text style={av.next}>Next tending · {longDate(nextTending)}, under a {phaseName(nightOf(nextTending)).toLowerCase()} moon</Text>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      {/* Spilled explanation modal */}
      <SpilledExplanationModal
        visible={showSpilledExplanation}
        onClose={() => setShowSpilledExplanation(false)}
      />

      {/* Delete confirmation modal */}
      <Modal visible={showDeleteModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Delete this record?</Text>
            <Text style={styles.modalMessage}>
              This action cannot be undone.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.modalButtonSecondary,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => setShowDeleteModal(false)}
                disabled={isLoading}
              >
                <Text style={styles.modalButtonSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.modalButtonDanger,
                  pressed && styles.buttonPressed,
                  isLoading && styles.buttonDisabled,
                ]}
                onPress={confirmDeleteResult}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color={theme.background} />
                ) : (
                  <Text style={styles.modalButtonDangerText}>Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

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
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    ...theme.typography.body,
    color: theme.textSecondary,
    marginBottom: 16,
  },
  backLink: {
    marginTop: 16,
  },
  backLinkText: {
    ...theme.typography.button,
    color: theme.primary,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: theme.radius.md,
    backgroundColor: theme.surface,
  },
  pageTitle: {
    ...theme.typography.pageTitle,
    color: theme.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  statusBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    marginBottom: 20,
    alignSelf: 'flex-start',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoButton: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  statusEmoji: {
    fontFamily: F.sans,
    fontSize: 18,
  },
  statusLabel: {
    ...theme.typography.badge,
  },
  intentionCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: 16,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: theme.primary,
    ...theme.shadows.card,
  },
  cardLabel: {
    ...theme.typography.sectionLabel,
    color: theme.textMuted,
    marginBottom: 8,
  },
  intentionText: {
    ...theme.typography.body,
    color: theme.textPrimary,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  ritualName: {
    ...theme.typography.bodySmall,
    color: theme.textSecondary,
  },
  spilledHelpSection: {
    marginBottom: 24,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: theme.primary + '15',
    borderRadius: theme.radius.md,
    borderLeftWidth: 3,
    borderLeftColor: theme.primary,
  },
  spilledHelpContent: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  spilledHelpEmoji: {
    fontFamily: F.sans,
    fontSize: 28,
    marginTop: 2,
  },
  spilledHelpText: {
    flex: 1,
    gap: 4,
  },
  spilledHelpTitle: {
    ...theme.typography.cardTitle,
    color: theme.textPrimary,
  },
  spilledHelpDescription: {
    ...theme.typography.bodySmall,
    color: theme.textSecondary,
    lineHeight: 18,
  },
  spilledHelpLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  spilledHelpLinkText: {
    ...theme.typography.button,
    color: theme.primary,
  },
  categoriesContainer: {
    marginBottom: 24,
  },
  sectionLabel: {
    ...theme.typography.sectionLabel,
    color: theme.textMuted,
    marginBottom: 12,
  },
  categoryBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
  },
  categoryBadgeText: {
    ...theme.typography.badge,
  },
  progressSection: {
    marginBottom: 32,
  },
  progressExplainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: theme.surfaceLight,
    borderRadius: theme.radius.md,
  },
  progressExplainerText: {
    ...theme.typography.bodySmall,
    color: theme.textMuted,
    flex: 1,
    marginTop: 2,
  },
  resultsSection: {
    marginBottom: 24,
  },
  resultsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  resultCount: {
    ...theme.typography.badge,
    color: theme.primary,
    backgroundColor: theme.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    overflow: 'hidden',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    backgroundColor: theme.surfaceLight,
    borderRadius: theme.radius.lg,
  },
  emptyStateEmoji: {
    fontFamily: F.sans,
    fontSize: 48,
    marginBottom: 12,
  },
  emptyStateText: {
    ...theme.typography.cardTitle,
    color: theme.textSecondary,
    marginBottom: 8,
  },
  emptyStateSubtext: {
    ...theme.typography.bodySmall,
    color: theme.textMuted,
    textAlign: 'center',
  },
  resultsList: {
    gap: 16,
  },
  resultCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: 16,
    ...theme.shadows.card,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  resultTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  resultTypeEmoji: {
    fontFamily: F.sans,
    fontSize: 24,
  },
  resultMetadata: {
    flex: 1,
    gap: 2,
  },
  resultType: {
    ...theme.typography.cardTitle,
    color: theme.textPrimary,
  },
  resultDate: {
    ...theme.typography.bodySmall,
    color: theme.textMuted,
  },
  deleteButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultNote: {
    ...theme.typography.body,
    color: theme.textPrimary,
    marginBottom: 12,
    lineHeight: 22,
  },
  resultImageContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginTop: 16,
  },
  actionsContainer: {
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: theme.radius.lg,
    ...theme.shadows.card,
  },
  primaryButton: {
    backgroundColor: theme.primary,
  },
  primaryButtonText: {
    ...theme.typography.button,
    color: theme.background,
  },
  secondaryButton: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.primary,
  },
  secondaryButtonText: {
    ...theme.typography.button,
    color: theme.primary,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: theme.backgroundSecondary,
    borderRadius: theme.radius.lg,
    padding: 24,
    width: '100%',
    ...theme.shadows.elevated,
  },
  modalTitle: {
    ...theme.typography.cardTitle,
    color: theme.textPrimary,
    marginBottom: 8,
  },
  modalMessage: {
    ...theme.typography.body,
    color: theme.textSecondary,
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'flex-end',
  },
  modalButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: theme.radius.md,
    minWidth: 100,
    alignItems: 'center',
  },
  modalButtonSecondary: {
    backgroundColor: theme.surface,
  },
  modalButtonSecondaryText: {
    ...theme.typography.button,
    color: theme.textPrimary,
  },
  modalButtonDanger: {
    backgroundColor: theme.error,
  },
  modalButtonDangerText: {
    ...theme.typography.button,
    color: theme.textPrimary,
  },
});

const av = StyleSheet.create({
  arc: { height: 230, marginTop: 4 },
  arcLbl: { position: 'absolute', textAlign: 'center', fontFamily: F.sans, fontSize: 12.5, color: C.textSoft },
  caption: { textAlign: 'center', fontFamily: F.sansMedium, fontSize: 10.5, letterSpacing: 1.2, color: C.goldDeep, marginTop: 8 },
  quoteMark: { textAlign: 'center', fontFamily: F.display, fontSize: 64, lineHeight: 56, color: 'rgba(227,201,138,0.55)', marginTop: 10 },
  intent: { textAlign: 'center', fontFamily: F.displayItalic, fontSize: 38, lineHeight: 44, color: C.textStrong, paddingHorizontal: 10 },
  from: { textAlign: 'center', fontFamily: F.display, fontSize: 17, color: C.textSoft, marginTop: 12 },
  empty: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 24, color: C.textMuted },
  sign: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', padding: 16, borderRadius: 22, borderWidth: 1, backgroundColor: 'rgba(30,15,60,0.62)', marginBottom: 12 },
  passIcon: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(227,201,138,0.6)', alignItems: 'center', justifyContent: 'center' },
  signType: { fontFamily: F.sansMedium, fontSize: 10.5, letterSpacing: 1.6 },
  dateChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(227,201,138,0.45)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  dateChipText: { fontFamily: F.sans, fontSize: 11.5, color: C.goldPale },
  signNote: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 25, color: C.textStrong, marginTop: 8 },
  hint: { fontFamily: F.displayItalic, fontSize: 13.5, color: C.textMuted, textAlign: 'center', marginTop: 2 },
  next: { fontFamily: F.displayItalic, fontSize: 15.5, color: C.textMuted, textAlign: 'center', marginTop: 18 },
});
