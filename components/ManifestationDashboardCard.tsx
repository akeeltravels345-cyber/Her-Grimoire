import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../constants/theme';
import { ManifestationRecord, Ritual } from '../services/mockData';

interface ManifestationDashboardCardProps {
  manifestation: ManifestationRecord;
  rituals: Ritual[];
  onPress?: () => void;
  onLogPress?: () => void;
  onDoRitualPress?: () => void;
}

const PHASE_COLORS = {
  brewing: '#A78BFA',
  stirring: '#4EA8DE',
  spilled: '#5EBD8A',
};

const PHASE_LABELS = {
  brewing: '🪄 BREWING',
  stirring: '🌊 STIRRING',
  spilled: '⭐ SPILLED',
};

const getPhaseEmoji = (status: 'brewing' | 'stirring' | 'spilled') => {
  switch (status) {
    case 'brewing': return '🧙';
    case 'stirring': return '🌊';
    case 'spilled': return '✨';
    default: return '🧙';
  }
};

const getProgressPercentage = (manifestation: ManifestationRecord): number => {
  const phaseMap = { brewing: 0.33, stirring: 0.66, spilled: 1 };
  return phaseMap[manifestation.status] * 100;
};

const getDaysLabel = (manifestation: ManifestationRecord): string => {
  const phaseMap = { brewing: 21, stirring: 28, spilled: 30 };
  const estimatedDays = phaseMap[manifestation.status];
  const createdAt = new Date(manifestation.createdAt);
  const now = new Date();
  const daysPassed = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, estimatedDays - daysPassed);
  return `${daysPassed} of ${estimatedDays} days`;
};

export default function ManifestationDashboardCard({
  manifestation,
  rituals,
  onPress,
  onLogPress,
  onDoRitualPress,
}: ManifestationDashboardCardProps) {
  const statusColor = PHASE_COLORS[manifestation.status];
  const progressPercent = getProgressPercentage(manifestation);
  const signCount = manifestation.results.length;
  const recentSign = manifestation.results.length > 0
    ? manifestation.results[manifestation.results.length - 1]
    : null;

  const ritualInfo = useMemo(() => {
    const sourceRitual = rituals.find(r => r.id === manifestation.ritualId);
    if (!sourceRitual) return { total: 0, completed: 0 };

    // Count completed and total journal entries
    const completed = sourceRitual.journal.filter(j => j).length || 0;
    const schedule = sourceRitual.schedule;

    let total = 21;
    if (schedule === 'weekly') total = 4;
    else if (schedule === 'daily') total = 21;
    else if (schedule === 'monthly') total = 1;

    return { total, completed };
  }, [manifestation.ritualId, rituals]);

  const isReady = manifestation.status === 'spilled';
  const borderColor = isReady ? statusColor : theme.border;
  const borderWidth = isReady ? 1.5 : 1;

  return (
    <Pressable
      style={[
        styles.card,
        { borderColor, borderWidth },
        isReady && { borderColor: statusColor, backgroundColor: theme.surface },
      ]}
      onPress={onPress}
    >
      {isReady && (
        <View style={[styles.readyBadge, { backgroundColor: `${statusColor}20` }]}>
          <Text style={[styles.readyBadgeText, { color: statusColor }]}>✨ READY</Text>
        </View>
      )}

      <View style={styles.header}>
        <View style={styles.titleSection}>
          <Text style={styles.emoji}>{getPhaseEmoji(manifestation.status)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{manifestation.ritualName}</Text>
            <Text style={styles.intention}>{manifestation.intention}</Text>
          </View>
        </View>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Progress</Text>
          <Text style={styles.progressValue}>{getDaysLabel(manifestation)}</Text>
        </View>
        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${progressPercent}%`, backgroundColor: statusColor },
            ]}
          />
        </View>
      </View>

      <View style={styles.phaseIndicators}>
        <View style={[
          styles.phaseChip,
          manifestation.status === 'brewing' && { backgroundColor: `${statusColor}28`, borderColor: `${statusColor}4d` },
          manifestation.status !== 'brewing' && styles.phaseChipInactive,
        ]}>
          <Text style={[
            styles.phaseChipText,
            manifestation.status === 'brewing' && { color: statusColor, fontWeight: '600' },
          ]}>🪄 BREWING</Text>
        </View>
        <View style={styles.phaseArrow}>
          <Text style={styles.phaseArrowText}>→</Text>
        </View>
        <View style={[
          styles.phaseChip,
          manifestation.status === 'stirring' && { backgroundColor: `${statusColor}28`, borderColor: `${statusColor}4d` },
          manifestation.status !== 'stirring' && styles.phaseChipInactive,
        ]}>
          <Text style={[
            styles.phaseChipText,
            manifestation.status === 'stirring' && { color: statusColor, fontWeight: '600' },
          ]}>🌊 STIRRING</Text>
        </View>
        <View style={styles.phaseArrow}>
          <Text style={styles.phaseArrowText}>→</Text>
        </View>
        <View style={[
          styles.phaseChip,
          manifestation.status === 'spilled' && { backgroundColor: `${statusColor}28`, borderColor: `${statusColor}4d` },
          manifestation.status !== 'spilled' && styles.phaseChipInactive,
        ]}>
          <Text style={[
            styles.phaseChipText,
            manifestation.status === 'spilled' && { color: statusColor, fontWeight: '600' },
          ]}>⭐ SPILLED</Text>
        </View>
      </View>

      <View style={[
        styles.statsGrid,
        isReady && { backgroundColor: `${statusColor}12` },
      ]}>
        <View>
          <Text style={styles.statLabel}>Rituals</Text>
          <Text style={styles.statValue}>{ritualInfo.completed}/{ritualInfo.total} completed</Text>
        </View>
        <View>
          <Text style={styles.statLabel}>Signs & Synchronicities</Text>
          <Text style={styles.statValue}>{signCount}</Text>
        </View>
      </View>

      {recentSign && (
        <View style={[
          styles.recentSignBox,
          { backgroundColor: `${statusColor}14`, borderLeftColor: statusColor },
        ]}>
          <Text style={styles.recentSignLabel}>Last sign</Text>
          <Text style={styles.recentSignText}>{recentSign.note}</Text>
        </View>
      )}

      <View style={styles.actions}>
        <Pressable
          style={[
            styles.actionButton,
            { backgroundColor: `${statusColor}1f`, borderColor: `${statusColor}40` },
          ]}
          onPress={onDoRitualPress}
        >
          <Text style={[styles.actionButtonText, { color: statusColor }]}>
            {isReady ? 'Finalize Ritual' : "Do Today's Ritual"}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.actionButton, styles.secondaryActionButton]}
          onPress={onLogPress}
        >
          <Text style={styles.secondaryActionButtonText}>
            {isReady ? 'Confirm Spill' : 'Log Progress'}
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 16,
    marginBottom: 16,
  },
  readyBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    zIndex: 10,
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  header: {
    marginBottom: 16,
    marginRight: 80,
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  emoji: {
    fontSize: 28,
    marginTop: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.textPrimary,
    marginBottom: 4,
  },
  intention: {
    fontSize: 13,
    color: theme.textSecondary,
    fontStyle: 'italic',
  },
  progressSection: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 12,
    color: theme.textSecondary,
  },
  progressValue: {
    fontSize: 12,
    color: theme.textSecondary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: theme.surface2,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  phaseIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  phaseChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 0.5,
  },
  phaseChipInactive: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(255,255,255,0.1)',
  },
  phaseChipText: {
    fontSize: 11,
    fontWeight: '500',
    color: theme.textMuted,
  },
  phaseArrow: {
    marginHorizontal: 2,
  },
  phaseArrowText: {
    fontSize: 12,
    color: theme.textMuted,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    backgroundColor: theme.surface2,
    borderRadius: 8,
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 12,
    color: theme.textSecondary,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.textPrimary,
  },
  recentSignBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderLeftWidth: 2,
    borderRadius: 4,
    marginBottom: 12,
  },
  recentSignLabel: {
    fontSize: 12,
    color: theme.textSecondary,
    marginBottom: 4,
  },
  recentSignText: {
    fontSize: 13,
    color: theme.textPrimary,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  secondaryActionButton: {
    backgroundColor: theme.surface2,
    borderColor: theme.border,
  },
  secondaryActionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.textSecondary,
  },
});
