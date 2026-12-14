import React, { useEffect } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle, getProfile, timeAgo } from '../services/communityStore';

const KIND_META: Record<string, { glyph: string; text: (actor: string) => string }> = {
  candle: { glyph: '🕯', text: a => `${a} lit a candle on your post.` },
  comment: { glyph: '💬', text: a => `${a} replied to your post.` },
  friend: { glyph: '💜', text: a => `${a} added you as a friend.` },
};

export default function CircleNotificationsScreen() {
  const router = useRouter();
  const { notifications, profiles, markNotificationsRead } = useCircle();

  useEffect(() => { markNotificationsRead(); }, []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any); }}
            style={styles.backBtn} hitSlop={12}
          >
            <CircleIcon name="arrow-left" size={20} color="#8878A8" />
          </Pressable>
          <Text style={styles.topTitle}>Notifications</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {notifications.length === 0 ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 30, marginBottom: 8 }}>🔔</Text>
              <Text style={styles.emptyTitle}>All quiet for now.</Text>
              <Text style={styles.emptySub}>When a sister lights a candle or replies, you'll hear it here.</Text>
            </View>
          ) : notifications.map(n => {
            const actor = n.actorId ? getProfile(profiles, n.actorId).craftName : 'Someone';
            const meta = KIND_META[n.kind] || { glyph: '✧', text: () => 'Something stirred in the circle.' };
            return (
              <Pressable
                key={n.id}
                style={[styles.row, !n.readAt && styles.rowUnread]}
                onPress={() => n.subjectId ? router.push({ pathname: '/circle-post/[id]', params: { id: n.subjectId } } as any) : null}
              >
                <Text style={{ fontSize: 18 }}>{meta.glyph}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowText}>{meta.text(actor)}</Text>
                  <Text style={styles.rowTime}>{timeAgo(n.createdAt)}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
  },
  topTitle: { fontSize: 16, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, color: '#F5D5E0', fontFamily: theme.fonts.serif, marginBottom: 6 },
  emptySub: { fontSize: 13, color: '#8878A8', textAlign: 'center', lineHeight: 19 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    padding: 14, marginBottom: 8,
  },
  rowUnread: { backgroundColor: 'rgba(232,200,138,0.07)', borderColor: 'rgba(232,200,138,0.25)' },
  rowText: { fontSize: 13, color: '#E9DCF2', lineHeight: 19 },
  rowTime: { fontSize: 11, color: '#8878A8', marginTop: 2 },
});
