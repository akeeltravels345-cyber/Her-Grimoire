import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle, getProfile, timeAgo } from '../services/communityStore';
import { Avatar } from './(tabs)/community';

export default function CircleSearchScreen() {
  const router = useRouter();
  const { posts, profiles } = useCircle();
  const [q, setQ] = useState('');

  const query = q.trim().toLowerCase();
  const memberResults = useMemo(() =>
    query ? profiles.filter(p => p.craftName.toLowerCase().includes(query)).slice(0, 6) : [],
  [query, profiles]);
  const postResults = useMemo(() =>
    query ? posts.filter(p =>
      p.text.toLowerCase().includes(query) || getProfile(profiles, p.authorId).craftName.toLowerCase().includes(query)
    ).slice(0, 20) : [],
  [query, posts, profiles]);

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
          <TextInput
            style={styles.searchInput}
            value={q}
            onChangeText={setQ}
            placeholder="Search the shadows..."
            placeholderTextColor="#8878A8"
            autoFocus
          />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {query && memberResults.length === 0 && postResults.length === 0 ? (
            <Text style={styles.emptyText}>Nothing found. The circle keeps growing.</Text>
          ) : null}

          {memberResults.length > 0 ? <Text style={styles.sectionLabel}>SISTERS</Text> : null}
          {memberResults.map(p => (
            <Pressable key={p.id} style={styles.memberRow} onPress={() => router.push({ pathname: '/circle-profile/[id]', params: { id: p.id } } as any)}>
              <Avatar color={p.avatarColor} glyph={p.avatarGlyph} size={36} imageUrl={p.avatarUrl} />
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>{p.craftName}</Text>
                {p.bio ? <Text style={styles.memberBio} numberOfLines={1}>{p.bio}</Text> : null}
              </View>
              <CircleIcon name="chevron-right" size={18} color="#8878A8" />
            </Pressable>
          ))}

          {postResults.length > 0 ? <Text style={styles.sectionLabel}>POSTS</Text> : null}
          {postResults.map(p => {
            const author = getProfile(profiles, p.authorId);
            return (
              <Pressable key={p.id} style={styles.postRow} onPress={() => router.push({ pathname: '/circle-post/[id]', params: { id: p.id } } as any)}>
                <Text style={styles.postAuthor}>{author.craftName} · {timeAgo(p.createdAt)}</Text>
                <Text style={styles.postText} numberOfLines={2}>{p.text}</Text>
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
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
  },
  searchInput: {
    flex: 1, height: 42, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    paddingHorizontal: 14, fontSize: 16, color: '#F5D5E0',
  },
  emptyText: { fontSize: 15, color: '#8878A8', fontStyle: 'italic', textAlign: 'center', marginTop: 40 },
  sectionLabel: { fontSize: 12, fontWeight: '600', color: '#8878A8', letterSpacing: 1.4, marginTop: 14, marginBottom: 10 },
  memberRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    padding: 12, marginBottom: 8,
  },
  memberName: { fontSize: 15, fontWeight: '600', color: '#F5D5E0' },
  memberBio: { fontSize: 13, color: '#8878A8', marginTop: 1 },
  postRow: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    padding: 12, marginBottom: 8,
  },
  postAuthor: { fontSize: 13, fontWeight: '700', color: '#8878A8', marginBottom: 4 },
  postText: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 21 },
});
