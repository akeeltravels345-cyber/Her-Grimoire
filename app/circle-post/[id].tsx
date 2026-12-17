import React, { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, Platform, KeyboardAvoidingView, Image, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../../components/CircleIcon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../../constants/theme';
import StarField from '../../components/StarField';
import * as Clipboard from 'expo-clipboard';
import { useCircle, getProfile, timeAgo, EDIT_WINDOW_MS } from '../../services/communityStore';
import { Avatar, CandleButton } from '../(tabs)/community';

export default function CirclePostScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { posts, comments, profiles, challenges, toggleCandle, addComment, markAnswered, meId, myProfile, reportContent, blockMember, removePost, togglePinPost, editPost, deleteOwnPost } = useCircle();
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuNote, setMenuNote] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const post = posts.find(p => p.id === id);
  if (!post) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#8878A8' }}>This post has drifted away.</Text>
      </View>
    );
  }

  const author = getProfile(profiles, post.authorId);
  const postComments = comments.filter(c => c.postId === post.id);
  const lit = meId ? post.candles.includes(meId) : false;
  const challenge = post.challengeId ? challenges.find(c => c.id === post.challengeId) : undefined;
  const mine = post.authorId === meId;
  const canEdit = mine && (Date.now() - new Date(post.createdAt).getTime() < EDIT_WINDOW_MS);

  const send = () => {
    if (!draft.trim()) return;
    Haptics.selectionAsync();
    addComment(post.id, draft);
    setDraft('');
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.topRow}>
            <Pressable
              onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any); }}
              style={styles.backBtn} hitSlop={12}
            >
              <CircleIcon name="arrow-left" size={20} color="#8878A8" />
            </Pressable>
            <Text style={styles.topTitle}>{post.isQuestion ? 'Question' : 'Post'}</Text>
            <Pressable onPress={() => { setMenuNote(null); setMenuOpen(true); }} style={styles.backBtn} hitSlop={12}>
              <CircleIcon name="more" size={20} color="#8878A8" />
            </Pressable>
          </View>

          <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
            <Pressable style={styles.menuBackdrop} onPress={() => setMenuOpen(false)}>
              <View style={styles.menuSheet}>
                {menuNote ? (
                  <Text style={styles.menuNote}>{menuNote}</Text>
                ) : (
                  <>
                    {canEdit ? (
                      <Pressable style={styles.menuRow} onPress={() => { setEditDraft(post.text); setEditing(true); setMenuOpen(false); }}>
                        <CircleIcon name="pencil" size={17} color="#E8C88A" />
                        <Text style={styles.menuRowText}>Edit post</Text>
                      </Pressable>
                    ) : null}
                    {mine ? (
                      <Pressable style={styles.menuRow} onPress={() => {
                        deleteOwnPost(post.id);
                        setMenuOpen(false);
                        if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any);
                      }}>
                        <CircleIcon name="trash" size={17} color="#F09595" />
                        <Text style={styles.menuRowText}>Delete post</Text>
                      </Pressable>
                    ) : null}
                    {!mine ? (
                      <Pressable style={styles.menuRow} onPress={async () => {
                        const ok = await reportContent('post', post.id, '');
                        setMenuNote(ok ? 'The keepers have seen this. Thank you for guarding the circle.' : 'Something slipped. Try again in a moment.');
                      }}>
                        <CircleIcon name="flag" size={17} color="#F09595" />
                        <Text style={styles.menuRowText}>Report this post</Text>
                      </Pressable>
                    ) : null}
                    {!mine ? (
                      <Pressable style={styles.menuRow} onPress={async () => {
                        await blockMember(post.authorId);
                        setMenuOpen(false);
                        if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any);
                      }}>
                        <CircleIcon name="block" size={17} color="#F09595" />
                        <Text style={styles.menuRowText}>Block {author.craftName}</Text>
                      </Pressable>
                    ) : null}
                    {myProfile && (myProfile.role === 'admin' || myProfile.role === 'keeper') ? (
                      <>
                        <Pressable style={styles.menuRow} onPress={() => { togglePinPost(post.id); setMenuOpen(false); }}>
                          <CircleIcon name="pin" size={17} color="#E8C88A" />
                          <Text style={styles.menuRowText}>{post.pinned ? 'Unpin from the top' : 'Pin to the top'}</Text>
                        </Pressable>
                        <Pressable style={styles.menuRow} onPress={() => {
                          removePost(post.id);
                          setMenuOpen(false);
                          if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any);
                        }}>
                          <CircleIcon name="eye-off" size={17} color="#F09595" />
                          <Text style={styles.menuRowText}>Remove this post (keeper)</Text>
                        </Pressable>
                      </>
                    ) : null}
                    <Pressable style={styles.menuRow} onPress={async () => {
                      await Clipboard.setStringAsync(`https://grimoire-circle.vercel.app/circle-post/${post.id}`);
                      setMenuNote('Link copied. Share it with a sister.');
                    }}>
                      <CircleIcon name="link" size={17} color="#7EC4E8" />
                      <Text style={styles.menuRowText}>Copy link to this post</Text>
                    </Pressable>
                    <Pressable style={styles.menuRow} onPress={() => setMenuOpen(false)}>
                      <CircleIcon name="close" size={17} color="#8878A8" />
                      <Text style={[styles.menuRowText, { color: '#8878A8' }]}>Never mind</Text>
                    </Pressable>
                  </>
                )}
              </View>
            </Pressable>
          </Modal>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
            <View style={styles.postHeader}>
              <Pressable onPress={() => router.push({ pathname: '/circle-profile/[id]', params: { id: author.id } } as any)}>
                <Avatar color={author.avatarColor} glyph={author.avatarGlyph} size={44} imageUrl={author.avatarUrl} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.author}>{author.craftName}</Text>
                <Text style={styles.time}>{timeAgo(post.createdAt)}</Text>
              </View>
            </View>

            {challenge ? (
              <View style={styles.challengeRibbon}>
                <Text style={styles.challengeRibbonText}>{challenge.emoji} {challenge.title}</Text>
              </View>
            ) : null}

            {editing ? (
              <View>
                <TextInput
                  style={styles.editInput}
                  value={editDraft}
                  onChangeText={setEditDraft}
                  multiline
                  autoFocus
                />
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                  <Pressable
                    style={[styles.editSaveBtn, !editDraft.trim() && { opacity: 0.4 }]}
                    disabled={!editDraft.trim()}
                    onPress={() => { editPost(post.id, editDraft); setEditing(false); }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1F0A' }}>Save</Text>
                  </Pressable>
                  <Pressable style={styles.editCancelBtn} onPress={() => setEditing(false)}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: '#8878A8' }}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Text style={styles.postText}>{post.text}{post.edited ? <Text style={{ fontSize: 11, color: '#8878A8' }}>  · edited</Text> : null}</Text>
            )}

            {post.imageUrls && post.imageUrls.length > 0 ? (
              <View style={{ gap: 8, marginTop: 12 }}>
                {post.imageUrls.map((u, i) => (
                  <Image key={i} source={{ uri: u }} style={styles.realImage} />
                ))}
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <CandleButton lit={lit} count={post.candles.length} onToggle={() => toggleCandle(post.id)} label />
              {mine && post.isQuestion && !post.answered ? (
                <Pressable style={styles.answeredBtn} onPress={() => { Haptics.selectionAsync(); markAnswered(post.id); }}>
                  <Text style={styles.answeredBtnText}>Mark answered ✓</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.divider} />
            <Text style={styles.commentsLabel}>
              {postComments.length === 0
                ? 'No replies yet. Be the first voice.'
                : `${postComments.length} repl${postComments.length === 1 ? 'y' : 'ies'}`}
            </Text>

            {postComments.map(c => {
              const cAuthor = getProfile(profiles, c.authorId);
              return (
                <View key={c.id} style={styles.commentRow}>
                  <Avatar color={cAuthor.avatarColor} glyph={cAuthor.avatarGlyph} size={30} imageUrl={cAuthor.avatarUrl} />
                  <View style={styles.commentBubble}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                      <Text style={styles.commentAuthor}>{cAuthor.craftName}</Text>
                      <Text style={styles.time}>{timeAgo(c.createdAt)}</Text>
                    </View>
                    <Text style={styles.commentText}>{c.text}</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.composerBar}>
            <TextInput
              style={styles.composerInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="Add your voice..."
              placeholderTextColor="#8878A8"
              multiline
            />
            <Pressable style={[styles.sendBtn, !draft.trim() && { opacity: 0.4 }]} onPress={send} disabled={!draft.trim()}>
              <CircleIcon name="arrow-up" size={20} color="#2A1F0A" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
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
  topTitle: { fontSize: 14, fontWeight: '600', color: '#C4B0D8' },

  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  author: { fontSize: 15, fontWeight: '600', color: '#F5D5E0' },
  time: { fontSize: 11, color: '#8878A8', marginTop: 1 },

  challengeRibbon: {
    alignSelf: 'flex-start', backgroundColor: 'rgba(201,160,220,0.12)',
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 10,
  },
  challengeRibbonText: { fontSize: 11, color: '#DFC4EB', fontWeight: '600' },

  postText: {
    fontSize: 17, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 25,
  },
  editInput: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.4)',
    padding: 12, fontSize: 16, color: '#F5D5E0', fontFamily: theme.fonts.serif,
    minHeight: 90, textAlignVertical: 'top',
  },
  editSaveBtn: { backgroundColor: '#E8C88A', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9 },
  editCancelBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  postImage: {
    height: 190, borderRadius: 14, marginTop: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  realImage: { width: '100%', height: 260, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)' },
  menuBackdrop: {
    flex: 1, backgroundColor: 'rgba(10,5,25,0.7)', justifyContent: 'flex-end',
  },
  menuSheet: {
    backgroundColor: '#241245', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 18, paddingBottom: 34,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)',
  },
  menuRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingHorizontal: 6,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  menuRowText: { fontSize: 15, color: '#E9DCF2', fontWeight: '600' },
  menuNote: {
    fontSize: 14, color: '#DFC4EB', textAlign: 'center', lineHeight: 21,
    paddingVertical: 18, fontStyle: 'italic',
  },

  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  candleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
  },
  candleBtnLit: { backgroundColor: 'rgba(232,200,138,0.14)', borderColor: 'rgba(232,200,138,0.4)' },
  candleLabel: { fontSize: 12, fontWeight: '600', color: '#8878A8' },
  answeredBtn: {
    backgroundColor: 'rgba(126,212,168,0.12)', borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(126,212,168,0.35)',
  },
  answeredBtnText: { fontSize: 12, fontWeight: '700', color: '#7ED4A8' },

  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginVertical: 16 },
  commentsLabel: { fontSize: 12, color: '#8878A8', marginBottom: 12 },

  commentRow: { flexDirection: 'row', gap: 10, marginBottom: 12, alignItems: 'flex-start' },
  commentBubble: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    padding: 11, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  commentAuthor: { fontSize: 12, fontWeight: '700', color: '#DFC4EB' },
  commentText: { fontSize: 13, color: '#E9DCF2', lineHeight: 19, marginTop: 3 },

  composerBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 16, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(28,14,58,0.85)',
  },
  composerInput: {
    flex: 1, minHeight: 40, maxHeight: 110,
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 14, color: '#F5D5E0',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#E8C88A',
    alignItems: 'center', justifyContent: 'center',
  },
});
