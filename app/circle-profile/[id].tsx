import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../../components/CircleIcon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '../../constants/theme';
import StarField from '../../components/StarField';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useCircle, getProfile, timeAgo } from '../../services/communityStore';
import { Avatar } from '../(tabs)/community';

const BADGE_META: Record<string, { label: string; glyph: string }> = {
  first_flame: { label: 'First Flame', glyph: '🕯' },
  circle_keeper: { label: 'Circle Keeper', glyph: '✦' },
};

export default function CircleProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profiles, posts, comments, meId, myProfile, signOut, updateMyProfile, changePassword, uploadAvatar, myFriendIds, toggleFriend } = useCircle();
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editNickname, setEditNickname] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editNote, setEditNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isMe = !id || id === meId;
  const profile = isMe ? (myProfile || getProfile(profiles, meId || '')) : getProfile(profiles, id);

  const theirPosts = posts
    .filter(p => p.authorId === profile.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const joined = new Date(profile.joinedAt);
  const joinedLabel = joined.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const moons = Math.max(1, Math.floor((Date.now() - joined.getTime()) / (29.53 * 86400_000)));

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
          {isMe ? (
            <Pressable
              onPress={() => {
                setEditNickname(profile.craftName);
                setEditBio(profile.bio);
                setEditPassword('');
                setEditNote(null);
                setEditOpen(true);
              }}
              style={styles.backBtn} hitSlop={12}
            >
              <CircleIcon name="pencil" size={18} color="#E8C88A" />
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        <Modal visible={editOpen} transparent animationType="fade" onRequestClose={() => setEditOpen(false)}>
          <KeyboardAvoidingView style={styles.editBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.editSheet}>
              <Text style={styles.editTitle}>Tend your profile</Text>

              <Text style={styles.editLabel}>COMMUNITY NICKNAME</Text>
              <TextInput style={styles.editInput} value={editNickname} onChangeText={setEditNickname} placeholderTextColor="#8878A8" />

              <Text style={styles.editLabel}>A LINE ABOUT YOU</Text>
              <TextInput style={[styles.editInput, { minHeight: 60, textAlignVertical: 'top' }]} value={editBio} onChangeText={setEditBio} multiline placeholderTextColor="#8878A8" />

              <Text style={styles.editLabel}>NEW PASSWORD (LEAVE EMPTY TO KEEP)</Text>
              <TextInput style={styles.editInput} value={editPassword} onChangeText={setEditPassword} secureTextEntry placeholder="At least 6 characters" placeholderTextColor="#8878A8" />

              {editNote ? <Text style={styles.editNote}>{editNote}</Text> : null}

              <Pressable
                style={[styles.editSave, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={async () => {
                  setSaving(true); setEditNote(null);
                  let err = await updateMyProfile({ nickname: editNickname, bio: editBio });
                  if (!err && editPassword.trim()) err = await changePassword(editPassword.trim());
                  setSaving(false);
                  if (err) setEditNote(err);
                  else setEditOpen(false);
                }}
              >
                <Text style={styles.editSaveText}>{saving ? 'Saving...' : 'Save'}</Text>
              </Pressable>
              <Pressable style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setEditOpen(false)}>
                <Text style={{ fontSize: 15, color: '#8878A8', textDecorationLine: 'underline' }}>Close</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Pressable
              disabled={!isMe || avatarBusy}
              onPress={async () => {
                Haptics.selectionAsync();
                const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsEditing: true, aspect: [1, 1] });
                if (!r.canceled && r.assets[0]) {
                  setAvatarBusy(true);
                  await uploadAvatar(r.assets[0].uri);
                  setAvatarBusy(false);
                }
              }}
            >
              <Avatar color={profile.avatarColor} glyph={profile.avatarGlyph} size={84} imageUrl={profile.avatarUrl} />
              {isMe ? (
                <View style={styles.avatarEditBadge}>
                  <CircleIcon name={avatarBusy ? 'hourglass' : 'camera'} size={13} color="#2A1F0A" />
                </View>
              ) : null}
            </Pressable>
            <Text style={styles.name}>{profile.craftName}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            {profile.intention ? (
              <View style={styles.intentionPill}><Text style={styles.intentionPillText}>🕯 {profile.intention}</Text></View>
            ) : null}
            <Text style={styles.joined}>
              In the circle since {joinedLabel} · {moons} moon{moons === 1 ? '' : 's'}
            </Text>
            {profile.path && profile.path.length > 0 ? (
              <View style={styles.pathRow}>
                {profile.path.map(pth => (
                  <View key={pth} style={styles.pathChip}><Text style={styles.pathChipText}>{pth}</Text></View>
                ))}
              </View>
            ) : null}

            {!isMe ? (
              <Pressable
                style={[styles.friendBtn, myFriendIds.includes(profile.id) && styles.friendBtnOn]}
                onPress={() => { Haptics.selectionAsync(); toggleFriend(profile.id); }}
              >
                <Text style={[styles.friendBtnText, myFriendIds.includes(profile.id) && { color: '#7ED4A8' }]}>
                  {myFriendIds.includes(profile.id) ? 'Friends ✓' : '+ Add friend'}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.statsRow}>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{theirPosts.length}</Text>
                <Text style={styles.statLabel}>POSTS</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{theirPosts.reduce((n, p) => n + p.candles.length, 0)}</Text>
                <Text style={styles.statLabel}>CANDLES</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{comments.filter(c => c.authorId === profile.id).length}</Text>
                <Text style={styles.statLabel}>REPLIES</Text>
              </View>
            </View>

            {profile.badges.length > 0 ? (
              <View style={styles.badgeRow}>
                {profile.badges.map(b => {
                  const meta = BADGE_META[b] || { label: b, glyph: '✧' };
                  return (
                    <View key={b} style={styles.badge}>
                      <Text style={{ fontSize: 14 }}>{meta.glyph}</Text>
                      <Text style={styles.badgeText}>{meta.label}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>

          <Text style={styles.sectionLabel}>
            {theirPosts.length === 0
              ? (isMe ? 'YOU HAVEN’T POSTED YET' : 'NO POSTS YET')
              : `POSTS · ${theirPosts.length}`}
          </Text>

          {theirPosts.length === 0 && isMe ? (
            <Pressable style={styles.firstPostCard} onPress={() => router.push('/circle-compose' as any)}>
              <Text style={styles.firstPostTitle}>Light your first flame</Text>
              <Text style={styles.firstPostSub}>Introduce yourself, ask a question, or share your altar.</Text>
            </Pressable>
          ) : null}

          {theirPosts.map(p => {
            const commentCount = comments.filter(c => c.postId === p.id).length;
            return (
              <Pressable
                key={p.id}
                style={styles.postRow}
                onPress={() => router.push({ pathname: '/circle-post/[id]', params: { id: p.id } } as any)}
              >
                <Text style={styles.postRowText} numberOfLines={3}>{p.text}</Text>
                <View style={styles.postRowMeta}>
                  {p.isQuestion ? <Text style={styles.postRowTag}>{p.answered ? 'Answered ✓' : 'Question'}</Text> : null}
                  <Text style={styles.postRowMetaText}>🕯 {p.candles.length}</Text>
                  <Text style={styles.postRowMetaText}>💬 {commentCount}</Text>
                  <Text style={[styles.postRowMetaText, { marginLeft: 'auto' }]}>{timeAgo(p.createdAt)}</Text>
                </View>
              </Pressable>
            );
          })}

          {isMe ? (
            <Pressable
              style={styles.signOutBtn}
              onPress={async () => { await signOut(); router.replace('/(tabs)/community' as any); }}
            >
              <Text style={styles.signOutText}>Leave quietly (sign out)</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
  },

  hero: { alignItems: 'center', paddingVertical: 18 },
  avatarEditBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 26, height: 26, borderRadius: 13, backgroundColor: '#E8C88A',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#1C0E3A',
  },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    paddingVertical: 12, paddingHorizontal: 8, alignSelf: 'stretch',
  },
  statCell: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.1)' },
  statValue: { fontSize: 20, color: '#F5D5E0', fontFamily: theme.fonts.serif },
  statLabel: { fontSize: 11, fontWeight: '600', color: '#8878A8', letterSpacing: 1.2, marginTop: 2 },
  name: {
    fontSize: 24, fontWeight: '700', color: '#F5D5E0',
    fontFamily: theme.fonts.serif, marginTop: 12,
  },
  bio: {
    fontSize: 15, color: '#C4B0D8', fontFamily: theme.fonts.serif, fontStyle: 'italic',
    textAlign: 'center', marginTop: 6, lineHeight: 22, paddingHorizontal: 24,
  },
  joined: { fontSize: 14, color: '#8878A8', marginTop: 8 },
  intentionPill: {
    marginTop: 10, backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.3)',
    paddingHorizontal: 13, paddingVertical: 7,
  },
  intentionPillText: { fontSize: 14, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: '#E8C88A' },
  pathRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  pathChip: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12, paddingVertical: 6,
  },
  pathChipText: { fontSize: 13, fontWeight: '600', color: '#C4B0D8' },
  friendBtn: {
    marginTop: 12, backgroundColor: 'rgba(232,200,138,0.14)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.4)',
    paddingHorizontal: 20, paddingVertical: 10,
  },
  friendBtnOn: { backgroundColor: 'rgba(126,212,168,0.12)', borderColor: 'rgba(126,212,168,0.4)' },
  friendBtnText: { fontSize: 15, fontWeight: '700', color: '#E8C88A' },

  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 14,
    paddingHorizontal: 11, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.28)',
  },
  badgeText: { fontSize: 13, fontWeight: '600', color: '#E8C88A' },

  sectionLabel: {
    fontSize: 12, fontWeight: '600', color: '#8878A8', letterSpacing: 1.4,
    marginTop: 10, marginBottom: 10,
  },

  firstPostCard: {
    backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.28)', padding: 16,
  },
  firstPostTitle: { fontSize: 17, color: '#E8C88A', fontFamily: theme.fonts.serif, fontWeight: '700' },
  firstPostSub: { fontSize: 15, color: '#C4B0D8', marginTop: 4, lineHeight: 21 },

  postRow: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    padding: 14, marginBottom: 10,
  },
  postRowText: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 22 },
  postRowMeta: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  postRowTag: { fontSize: 13, fontWeight: '700', color: '#7EC4E8' },
  postRowMetaText: { fontSize: 13, color: '#8878A8' },
  signOutBtn: { alignItems: 'center', paddingVertical: 22 },
  editBackdrop: { flex: 1, backgroundColor: 'rgba(10,5,25,0.75)', justifyContent: 'center', paddingHorizontal: 24 },
  editSheet: {
    backgroundColor: '#241245', borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  editTitle: { fontSize: 20, color: '#F5D5E0', fontFamily: theme.fonts.serif, textAlign: 'center', marginBottom: 16 },
  editLabel: { fontSize: 11, fontWeight: '600', color: '#8878A8', letterSpacing: 1.2, marginBottom: 6 },
  editInput: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
    fontSize: 15, color: '#F5D5E0',
  },
  editNote: { fontSize: 14, color: '#F09595', textAlign: 'center', marginBottom: 8 },
  editSave: { backgroundColor: '#E8C88A', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  editSaveText: { fontSize: 15, fontWeight: '700', color: '#2A1F0A' },
  signOutText: { fontSize: 14, color: '#8878A8', textDecorationLine: 'underline' },
});
