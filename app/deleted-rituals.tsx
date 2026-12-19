import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '../constants/theme';
import { useApp } from '../contexts/AppContext';
import StarField from '../components/StarField';
import { F, C, Ornament } from '../components/rd';
import { TopBar, CircleBtn, shortDate } from '../components/rd/kit';
import { resolveCategory, resolveCategoryColor } from '../utils/categoryHelpers';
import { DeletedRitualBundle } from '../services/mockData';

const TRASH_RETENTION_DAYS = 30;

function daysLeft(bundle: DeletedRitualBundle): number {
  const expires = new Date(bundle.deletedAt).getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((expires - Date.now()) / (24 * 60 * 60 * 1000)));
}

const firstCategory = (r: any): string | undefined => (Array.isArray(r?.categories) && r.categories[0]) || r?.category;

function BundleCard({ bundle, onRestore, onPurge }: { bundle: DeletedRitualBundle; onRestore: () => void; onPurge: () => void }) {
  const { categories, categoryColors } = useApp();
  const [confirmingPurge, setConfirmingPurge] = useState(false);
  const first = bundle.rituals[0];
  const catKey = firstCategory(first);
  const cat = resolveCategory(catKey, categories);
  const catColor = resolveCategoryColor(catKey, categoryColors, categories, C.lavender);
  const count = bundle.rituals.length;
  const asks = bundle.manifestations.length;
  const signs = bundle.manifestations.reduce((n, m) => n + m.results.length, 0);
  const left = daysLeft(bundle);

  const parts: string[] = [];
  if (bundle.scope !== 'ritual') parts.push(`${count}-night series`);
  if (asks > 0) parts.push(`${asks} ask${asks === 1 ? '' : 's'}`);
  if (signs > 0) parts.push(`${signs} sign${signs === 1 ? '' : 's'}`);
  if (parts.length === 0) parts.push(first?.schedule && first.schedule !== 'as_needed' ? `${first.schedule} ritual` : 'one ritual');

  return (
    <View style={st.card}>
      <View style={st.cardTop}>
        <View style={[st.dot, { backgroundColor: catColor }]} />
        <Text style={st.cat} numberOfLines={1}>{(cat?.name || 'Ritual').toUpperCase()}</Text>
        <View style={{ flex: 1 }} />
        <Text style={[st.left, left <= 5 ? { color: C.rose } : null]}>{left} day{left === 1 ? '' : 's'} left</Text>
      </View>
      <Text style={st.name}>{bundle.label}</Text>
      <Text style={st.meta}>Deleted {shortDate(bundle.deletedAt)} · {parts.join(' · ')}</Text>
      <View style={st.actions}>
        <Pressable style={st.restore} onPress={onRestore}>
          <Text style={st.restoreText}>Restore</Text>
        </Pressable>
        <Pressable
          style={[st.purge, confirmingPurge ? st.purgeConfirm : null]}
          onPress={() => {
            if (confirmingPurge) onPurge();
            else { Haptics.selectionAsync(); setConfirmingPurge(true); setTimeout(() => setConfirmingPurge(false), 4000); }
          }}
        >
          <Text style={st.purgeText}>{confirmingPurge ? 'Tap again to confirm' : 'Delete forever'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function WaningMoon({ size = 54 }: { size?: number }) {
  return (
    <View style={{ width: size + 16, height: size + 16, alignItems: 'center', justifyContent: 'center' }}>
      <View style={st.moonGlow} />
      <Svg width={size} height={size} viewBox="0 0 54 54">
        <Circle cx={27} cy={27} r={26} fill="#241347" stroke="rgba(244,228,190,0.25)" />
        <Path d="M27 1 A26 26 0 0 0 27 53 A16 26 0 0 1 27 1Z" fill="#E9E0F0" opacity={0.9} />
      </Svg>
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
  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace('/profile' as any); };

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
        <TopBar left={<CircleBtn icon="arrow-back" label="Back" onPress={goBack} />} title="Recently deleted" />

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
          <View style={st.head}>
            <View style={{ flex: 1 }}>
              <Text style={st.title}>Recently Deleted</Text>
              <Text style={st.sub}>Deleted rituals rest here for one moon before they pass on. Restore one and its asks and signs come back with it.</Text>
            </View>
            <WaningMoon />
          </View>

          {deletedRituals.length === 0 ? (
            <View style={st.empty}>
              <Text style={st.emptyTitle}>Nothing rests here</Text>
              <Text style={st.emptyText}>When you delete a ritual or a series, it waits here for {TRASH_RETENTION_DAYS} days in case you change your mind.</Text>
            </View>
          ) : (
            <>
              <Ornament label={`${deletedRituals.length} resting`} style={{ marginTop: 22, marginBottom: 2 }} />
              {deletedRituals.map(b => (
                <BundleCard key={b.id} bundle={b} onRestore={() => handleRestore(b.id)} onPurge={() => handlePurge(b.id)} />
              ))}
              <Text style={st.foot}>After {TRASH_RETENTION_DAYS} days they are released for good.</Text>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 14 },
  title: { fontFamily: F.display, fontSize: 36, lineHeight: 40, color: C.textStrong },
  sub: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 23, color: C.textSoft, marginTop: 6 },
  moonGlow: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(201,160,220,0.12)' },
  card: { marginTop: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14, borderRadius: 20, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.55)' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  cat: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.6, color: C.cap, flexShrink: 1 },
  left: { fontFamily: F.sans, fontSize: 11, color: C.textMuted },
  name: { fontFamily: F.display, fontSize: 24, lineHeight: 28, color: C.textStrong, marginTop: 8 },
  meta: { fontFamily: F.displayItalic, fontSize: 15, color: C.textMuted, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  restore: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(227,201,138,0.55)', backgroundColor: 'rgba(227,201,138,0.08)' },
  restoreText: { fontFamily: F.sansMedium, fontSize: 13, color: C.goldPale },
  purge: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(232,160,172,0.25)' },
  purgeConfirm: { borderColor: C.rose, backgroundColor: 'rgba(232,160,172,0.12)' },
  purgeText: { fontFamily: F.sans, fontSize: 13, color: C.rose },
  foot: { fontFamily: F.displayItalic, fontSize: 15, color: C.cap, textAlign: 'center', marginTop: 20 },
  empty: { alignItems: 'center', padding: 28, borderRadius: 20, marginTop: 24, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.45)' },
  emptyTitle: { fontFamily: F.display, fontSize: 22, color: C.textStrong, marginBottom: 6 },
  emptyText: { fontFamily: F.sans, fontSize: 13, color: C.textMuted, textAlign: 'center', lineHeight: 19 },
});
