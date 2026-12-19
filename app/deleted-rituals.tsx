import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { useApp } from '../contexts/AppContext';
import StarField from '../components/StarField';
import { F } from '../components/rd';
import { PageTitle } from '../components/rd/kit';
import { DeletedRitualBundle } from '../services/mockData';

const TRASH_RETENTION_DAYS = 30;

function daysLeft(bundle: DeletedRitualBundle): number {
  const expires = new Date(bundle.deletedAt).getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((expires - Date.now()) / (24 * 60 * 60 * 1000)));
}

function deletedAgo(bundle: DeletedRitualBundle): string {
  const days = Math.floor((Date.now() - new Date(bundle.deletedAt).getTime()) / (24 * 60 * 60 * 1000));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function BundleCard({ bundle, onRestore, onPurge }: {
  bundle: DeletedRitualBundle;
  onRestore: () => void;
  onPurge: () => void;
}) {
  const [confirmingPurge, setConfirmingPurge] = useState(false);
  const count = bundle.rituals.length;
  const scopeLine = bundle.scope === 'ritual'
    ? 'Ritual'
    : `Series of ${count} ritual${count === 1 ? '' : 's'}`;
  const signCount = bundle.manifestations.reduce((n, m) => n + m.results.length, 0);

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName}>{bundle.label}</Text>
          <Text style={styles.cardMeta}>
            {scopeLine} · deleted {deletedAgo(bundle)}
            {signCount > 0 ? ` · ${signCount} sign${signCount === 1 ? '' : 's'} kept` : ''}
          </Text>
        </View>
        <Text style={styles.cardDaysLeft}>{daysLeft(bundle)}d left</Text>
      </View>

      <View style={styles.cardActions}>
        <Pressable style={styles.restoreBtn} onPress={onRestore}>
          <MaterialIcons name="restore" size={16} color="#5EBD8A" />
          <Text style={styles.restoreBtnText}>Restore</Text>
        </Pressable>
        <Pressable
          style={[styles.purgeBtn, confirmingPurge && styles.purgeBtnConfirm]}
          onPress={() => {
            if (confirmingPurge) onPurge();
            else { Haptics.selectionAsync(); setConfirmingPurge(true); setTimeout(() => setConfirmingPurge(false), 4000); }
          }}
        >
          <Text style={[styles.purgeBtnText, confirmingPurge && { color: theme.error }]}>
            {confirmingPurge ? 'Tap again to confirm' : 'Delete forever'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function DeletedRitualsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deletedRituals, restoreDeletedRituals, purgeDeletedRitualBundle } = useApp();

  const handleRestore = (bundleId: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    restoreDeletedRituals(bundleId);
  };

  const handlePurge = (bundleId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    purgeDeletedRitualBundle(bundleId);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(155,109,181,0.14)', 'rgba(155,109,181,0.05)', 'transparent']}
        locations={[0, 0.35, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 260, zIndex: 0 }}
        pointerEvents="none"
      />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <StarField starCount={25} showShootingStar={false} />

        <View style={styles.header}>
          <Pressable onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/profile' as any); }} style={styles.headerBtn} hitSlop={12}>
            <MaterialIcons name="chevron-left" size={22} color={theme.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
          showsVerticalScrollIndicator={false}
        >
          <PageTitle
            title="Recently Deleted"
            sub={`Deleted rituals rest here for ${TRASH_RETENTION_DAYS} days before they pass on. Restoring brings back their asks and signs too.`}
          />

          {deletedRituals.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyGlyph}>🌘</Text>
              <Text style={styles.emptyTitle}>Nothing rests here</Text>
              <Text style={styles.emptyText}>
                When you delete a ritual or a series, it waits here for {TRASH_RETENTION_DAYS} days in case you change your mind.
              </Text>
            </View>
          ) : (
            deletedRituals.map(b => (
              <BundleCard
                key={b.id}
                bundle={b}
                onRestore={() => handleRestore(b.id)}
                onPurge={() => handlePurge(b.id)}
              />
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  headerBtn: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontFamily: F.sansMedium, fontSize: 14, color: theme.textSecondary },

  card: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    padding: 14, marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  cardName: { fontFamily: F.display, fontSize: 17, color: '#F5D5E0' },
  cardMeta: { fontFamily: F.sans, fontSize: 12, color: '#8878A8', marginTop: 3 },
  cardDaysLeft: { fontFamily: F.sansMedium, fontSize: 11, color: '#8878A8', paddingTop: 3 },

  cardActions: { flexDirection: 'row', gap: 10 },
  restoreBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: 'rgba(94,189,138,0.12)', borderRadius: 10, paddingVertical: 10,
    borderWidth: 1, borderColor: 'rgba(94,189,138,0.35)',
  },
  restoreBtnText: { fontFamily: F.sansMedium, fontSize: 13, color: '#5EBD8A' },
  purgeBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 10, paddingVertical: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  purgeBtnConfirm: { borderColor: 'rgba(232,136,152,0.5)', backgroundColor: 'rgba(232,136,152,0.08)' },
  purgeBtnText: { fontFamily: F.sansMedium, fontSize: 13, color: '#8878A8' },

  emptyBox: {
    alignItems: 'center', padding: 28, borderRadius: 14, marginTop: 8,
    backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  emptyGlyph: { fontSize: 34, marginBottom: 10 },
  emptyTitle: { fontFamily: F.display, fontSize: 18, color: '#F5D5E0', marginBottom: 6 },
  emptyText: { fontFamily: F.sans, fontSize: 13, color: '#8878A8', textAlign: 'center', lineHeight: 19 },
});
