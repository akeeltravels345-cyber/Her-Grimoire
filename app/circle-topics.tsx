import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle, getProfile, timeAgo, TOPICS } from '../services/communityStore';
import { Avatar } from './(tabs)/community';

export default function CircleTopicsScreen() {
  const router = useRouter();
  const { posts, profiles } = useCircle();
  const [openTopic, setOpenTopic] = useState<string | null>(null);

  const topic = TOPICS.find(t => t.id === openTopic);
  const topicPosts = openTopic ? posts.filter(p => p.topic === openTopic).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              if (openTopic) { setOpenTopic(null); return; }
              if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any);
            }}
            style={styles.backBtn} hitSlop={12}
          >
            <CircleIcon name="arrow-left" size={20} color="#8878A8" />
          </Pressable>
          <Text style={styles.topTitle}>{topic ? `${topic.icon} ${topic.label}` : 'Topics'}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {!openTopic ? (
            <>
              <Text style={styles.sub}>Browse the circle by what's on your mind.</Text>
              {TOPICS.map(t => {
                const count = posts.filter(p => p.topic === t.id).length;
                return (
                  <Pressable key={t.id} style={styles.topicRow} onPress={() => setOpenTopic(t.id)}>
                    <Text style={{ fontSize: 22 }}>{t.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.topicLabel}>{t.label}</Text>
                      <Text style={styles.topicCount}>{count === 0 ? 'No posts yet — start it' : `${count} post${count === 1 ? '' : 's'}`}</Text>
                    </View>
                    <CircleIcon name="chevron-right" size={18} color="#8878A8" />
                  </Pressable>
                );
              })}
            </>
          ) : (
            <>
              {topicPosts.length === 0 ? (
                <Text style={styles.emptyText}>Nothing under this topic yet. Be the first voice.</Text>
              ) : topicPosts.map(p => {
                const author = getProfile(profiles, p.authorId);
                return (
                  <Pressable key={p.id} style={styles.postRow} onPress={() => router.push({ pathname: '/circle-post/[id]', params: { id: p.id } } as any)}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Avatar color={author.avatarColor} glyph={author.avatarGlyph} size={26} imageUrl={author.avatarUrl} />
                      <Text style={styles.postAuthor}>{author.craftName} · {timeAgo(p.createdAt)}</Text>
                    </View>
                    <Text style={styles.postText} numberOfLines={3}>{p.text}</Text>
                    <Text style={styles.postMeta}>🕯 {p.candles.length}</Text>
                  </Pressable>
                );
              })}
            </>
          )}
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
  topTitle: { fontSize: 17, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif },
  sub: { fontSize: 15, color: '#8878A8', fontStyle: 'italic', marginBottom: 14 },
  topicRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    padding: 15, marginBottom: 8,
  },
  topicLabel: { fontSize: 16, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif },
  topicCount: { fontSize: 13, color: '#8878A8', marginTop: 2 },
  emptyText: { fontSize: 15, color: '#8878A8', fontStyle: 'italic', textAlign: 'center', marginTop: 40 },
  postRow: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    padding: 13, marginBottom: 8,
  },
  postAuthor: { fontSize: 14, fontWeight: '700', color: '#C4B0D8' },
  postText: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 21 },
  postMeta: { fontSize: 13, color: '#8878A8', marginTop: 8 },
});
