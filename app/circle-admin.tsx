import React, { useEffect, useState } from 'react';
import {
  View, Text, Pressable, TextInput, StyleSheet, Platform, KeyboardAvoidingView, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle } from '../services/communityStore';
import { supabase } from '../services/supabaseClient';

interface ReportRow {
  id: string;
  subject_type: string;
  subject_id: string;
  reason: string;
  status: string;
  created_at: string;
}

export default function CircleAdminScreen() {
  const router = useRouter();
  const { myProfile, posts, comments, profiles, createChallenge, createEvent, removePost, feedbackList, fetchFeedback, uploadChallengeMedia } = useCircle();
  const isStaff = myProfile && (myProfile.role === 'admin' || myProfile.role === 'keeper');

  const [reports, setReports] = useState<ReportRow[]>([]);
  const [note, setNote] = useState<string | null>(null);

  // Challenge form
  const [chTitle, setChTitle] = useState('');
  const [chEmoji, setChEmoji] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chStart, setChStart] = useState('0');
  const [chLast, setChLast] = useState('7');
  const [chInstructions, setChInstructions] = useState('');
  const [chInstrType, setChInstrType] = useState<'text' | 'audio' | 'video'>('text');
  const [chMediaUrl, setChMediaUrl] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  // Event form
  const [evTitle, setEvTitle] = useState('');
  const [evEmoji, setEvEmoji] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evWhen, setEvWhen] = useState('');
  const [evWhere, setEvWhere] = useState('Video circle');

  const loadReports = async () => {
    const { data } = await supabase.from('reports').select('*').eq('status', 'open').order('created_at', { ascending: false });
    setReports((data as ReportRow[]) || []);
  };
  useEffect(() => { if (isStaff) { loadReports(); fetchFeedback(); } }, [isStaff]);

  if (!isStaff) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#8878A8' }}>This door is for the keepers.</Text>
      </View>
    );
  }

  const flash = (msg: string) => {
    setNote(msg);
    setTimeout(() => setNote(null), 3500);
  };

  const subjectPreview = (r: ReportRow): string => {
    if (r.subject_type === 'post') {
      const p = posts.find(x => x.id === r.subject_id);
      return p ? `"${p.text.slice(0, 90)}${p.text.length > 90 ? '...' : ''}"` : 'Post no longer visible';
    }
    if (r.subject_type === 'comment') {
      const c = comments.find(x => x.id === r.subject_id);
      return c ? `"${c.text.slice(0, 90)}"` : 'Comment no longer visible';
    }
    const pr = profiles.find(x => x.id === r.subject_id);
    return pr ? `Profile: ${pr.craftName}` : 'Profile';
  };

  const setReportStatus = async (id: string, status: 'handled' | 'dismissed') => {
    Haptics.selectionAsync();
    await supabase.from('reports').update({ status }).eq('id', id);
    loadReports();
  };

  return (
    <View style={styles.screen}>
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
            <Text style={styles.topTitle}>Keeper's table</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {note ? <Text style={styles.flash}>{note}</Text> : null}

            {/* ── Pulse ── */}
            <View style={styles.pulseRow}>
              <View style={styles.pulseCard}>
                <Text style={styles.pulseValue}>{profiles.length}</Text>
                <Text style={styles.pulseLabel}>MEMBERS</Text>
              </View>
              <View style={styles.pulseCard}>
                <Text style={styles.pulseValue}>{posts.filter(p => Date.now() - new Date(p.createdAt).getTime() < 7 * 86400_000).length}</Text>
                <Text style={styles.pulseLabel}>POSTS THIS WEEK</Text>
              </View>
              <View style={styles.pulseCard}>
                <Text style={styles.pulseValue}>{reports.length}</Text>
                <Text style={styles.pulseLabel}>OPEN REPORTS</Text>
              </View>
            </View>

            {/* ── Reports ── */}
            <Text style={styles.sectionLabel}>OPEN REPORTS{reports.length > 0 ? ` · ${reports.length}` : ''}</Text>
            {reports.length === 0 ? (
              <Text style={styles.quietText}>All quiet. The circle holds itself well.</Text>
            ) : (
              reports.map(r => (
                <View key={r.id} style={styles.card}>
                  <Text style={styles.reportKind}>{r.subject_type.toUpperCase()}{r.reason ? ` · "${r.reason}"` : ''}</Text>
                  <Text style={styles.reportPreview}>{subjectPreview(r)}</Text>
                  <View style={styles.reportActions}>
                    {r.subject_type === 'post' ? (
                      <Pressable style={[styles.smallBtn, styles.dangerBtn]} onPress={() => {
                        removePost(r.subject_id);
                        setReportStatus(r.id, 'handled');
                        flash('Post removed, report handled.');
                      }}>
                        <Text style={[styles.smallBtnText, { color: '#F09595' }]}>Remove post</Text>
                      </Pressable>
                    ) : null}
                    <Pressable style={styles.smallBtn} onPress={() => setReportStatus(r.id, 'handled')}>
                      <Text style={styles.smallBtnText}>Mark handled</Text>
                    </Pressable>
                    <Pressable style={styles.smallBtn} onPress={() => setReportStatus(r.id, 'dismissed')}>
                      <Text style={styles.smallBtnText}>Dismiss</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            {/* ── New challenge ── */}
            <Text style={styles.sectionLabel}>CAST A CHALLENGE</Text>
            <View style={styles.card}>
              <View style={styles.inlineRow}>
                <TextInput style={[styles.input, { width: 64, textAlign: 'center' }]} value={chEmoji} onChangeText={setChEmoji} placeholder="🕯" placeholderTextColor="#8878A8" />
                <TextInput style={[styles.input, { flex: 1 }]} value={chTitle} onChangeText={setChTitle} placeholder="Title" placeholderTextColor="#8878A8" />
              </View>
              <TextInput style={[styles.input, styles.multiline]} value={chDesc} onChangeText={setChDesc} placeholder="What the circle will do together..." placeholderTextColor="#8878A8" multiline />
              <View style={styles.inlineRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tinyLabel}>STARTS IN (DAYS)</Text>
                  <TextInput style={styles.input} value={chStart} onChangeText={setChStart} keyboardType="numeric" placeholderTextColor="#8878A8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tinyLabel}>DURATION (DAYS)</Text>
                  <TextInput style={styles.input} value={chLast} onChangeText={setChLast} keyboardType="numeric" placeholderTextColor="#8878A8" />
                </View>
              </View>
              <Text style={styles.tinyLabel}>INSTRUCTIONS</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {([['text', '✎ Text'], ['audio', '🎙 Audio'], ['video', '🎬 Video']] as const).map(([k, label]) => (
                  <Pressable
                    key={k}
                    style={[styles.instrChip, chInstrType === k && styles.instrChipOn]}
                    onPress={() => { Haptics.selectionAsync(); setChInstrType(k); }}
                  >
                    <Text style={[styles.instrChipText, chInstrType === k && { color: '#E8C88A' }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={chInstructions}
                onChangeText={setChInstructions}
                placeholder={"How it works, step by step. Start bullet lines with - "}
                placeholderTextColor="#8878A8"
                multiline
              />
              {chInstrType !== 'text' ? (
                <Pressable
                  style={styles.mediaPick}
                  onPress={async () => {
                    Haptics.selectionAsync();
                    const DocumentPicker = await import('expo-document-picker');
                    const r = await DocumentPicker.getDocumentAsync({
                      type: chInstrType === 'audio' ? 'audio/*' : 'video/*',
                      copyToCacheDirectory: true,
                    });
                    if (!r.canceled && r.assets?.[0]) {
                      setMediaBusy(true);
                      const url = await uploadChallengeMedia(r.assets[0].uri, r.assets[0].mimeType);
                      setChMediaUrl(url);
                      setMediaBusy(false);
                    }
                  }}
                >
                  <Text style={styles.mediaPickText}>
                    {mediaBusy ? 'Uploading...' : chMediaUrl
                      ? (chInstrType === 'audio' ? '🎙 Audio instructions attached ✓' : '🎬 Video walkthrough attached ✓')
                      : (chInstrType === 'audio' ? 'Tap to upload audio instructions' : 'Tap to upload a video walkthrough')}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                style={[styles.goldBtn, !chTitle.trim() && { opacity: 0.4 }]}
                disabled={!chTitle.trim()}
                onPress={async () => {
                  const err = await createChallenge({
                    title: chTitle, description: chDesc, emoji: chEmoji,
                    startsInDays: parseInt(chStart) || 0, lastsDays: parseInt(chLast) || 7,
                    instructions: chInstructions, instructionType: chInstrType, mediaUrl: chMediaUrl || undefined,
                  });
                  if (err) flash(err);
                  else { flash('Challenge cast into the circle.'); setChTitle(''); setChDesc(''); setChEmoji(''); setChInstructions(''); setChMediaUrl(null); setChInstrType('text'); }
                }}
              >
                <Text style={styles.goldBtnText}>Cast the challenge</Text>
              </Pressable>
            </View>

            {/* ── New event ── */}
            <Text style={styles.sectionLabel}>CALL A GATHERING</Text>
            <View style={styles.card}>
              <View style={styles.inlineRow}>
                <TextInput style={[styles.input, { width: 64, textAlign: 'center' }]} value={evEmoji} onChangeText={setEvEmoji} placeholder="🌕" placeholderTextColor="#8878A8" />
                <TextInput style={[styles.input, { flex: 1 }]} value={evTitle} onChangeText={setEvTitle} placeholder="Title" placeholderTextColor="#8878A8" />
              </View>
              <TextInput style={[styles.input, styles.multiline]} value={evDesc} onChangeText={setEvDesc} placeholder="What happens at this gathering..." placeholderTextColor="#8878A8" multiline />
              <Text style={styles.tinyLabel}>WHEN (YYYY-MM-DD HH:MM)</Text>
              <TextInput style={styles.input} value={evWhen} onChangeText={setEvWhen} placeholder="2026-09-10 19:30" placeholderTextColor="#8878A8" />
              <Text style={styles.tinyLabel}>WHERE</Text>
              <TextInput style={styles.input} value={evWhere} onChangeText={setEvWhere} placeholder="Video circle" placeholderTextColor="#8878A8" />
              <Pressable
                style={[styles.goldBtn, (!evTitle.trim() || !evWhen.trim()) && { opacity: 0.4 }]}
                disabled={!evTitle.trim() || !evWhen.trim()}
                onPress={async () => {
                  const err = await createEvent({
                    title: evTitle, description: evDesc, emoji: evEmoji,
                    startsAt: evWhen.trim().replace(' ', 'T'), location: evWhere,
                  });
                  if (err) flash(err);
                  else { flash('Gathering called.'); setEvTitle(''); setEvDesc(''); setEvEmoji(''); setEvWhen(''); }
                }}
              >
                <Text style={styles.goldBtnText}>Call the gathering</Text>
              </Pressable>
            </View>

            {/* ── Feedback inbox ── */}
            <Text style={styles.sectionLabel}>FEEDBACK INBOX{feedbackList.length > 0 ? ` · ${feedbackList.length}` : ''}</Text>
            {feedbackList.length === 0 ? (
              <Text style={styles.quietText}>No issues or ideas yet.</Text>
            ) : feedbackList.map(f => {
              const author = profiles.find(pr => pr.id === f.userId);
              return (
                <View key={f.id} style={styles.card}>
                  <Text style={[styles.reportKind, { color: f.kind === 'issue' ? '#F09595' : '#E8C88A' }]}>
                    {f.kind === 'issue' ? '🪲 ISSUE' : '✨ IDEA'}{author ? ` · ${author.craftName}` : ''}
                  </Text>
                  <Text style={styles.reportPreview}>{f.text}</Text>
                </View>
              );
            })}

            <Text style={styles.hint}>
              Pinning and removing individual posts lives in each post's ⋯ menu.
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
  },
  topTitle: { fontSize: 16, fontWeight: '600', color: '#E8C88A', fontFamily: theme.fonts.serif },

  flash: {
    fontSize: 15, color: '#7ED4A8', textAlign: 'center', marginBottom: 12,
    fontStyle: 'italic',
  },
  sectionLabel: {
    fontSize: 12, fontWeight: '600', color: '#8878A8', letterSpacing: 1.4,
    marginTop: 18, marginBottom: 10,
  },
  quietText: { fontSize: 15, color: '#8878A8', fontStyle: 'italic' },

  card: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    padding: 14, marginBottom: 12,
  },
  inlineRow: { flexDirection: 'row', gap: 10 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.28)',
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10,
    fontSize: 15, color: '#F5D5E0',
  },
  multiline: { minHeight: 64, textAlignVertical: 'top' },
  tinyLabel: { fontSize: 11, fontWeight: '600', color: '#8878A8', letterSpacing: 1.2, marginBottom: 6 },

  goldBtn: {
    backgroundColor: '#E8C88A', borderRadius: 12, paddingVertical: 12,
    alignItems: 'center', marginTop: 2,
  },
  goldBtnText: { fontSize: 15, fontWeight: '700', color: '#2A1F0A' },

  reportKind: { fontSize: 12, fontWeight: '700', color: '#F09595', letterSpacing: 1, marginBottom: 6 },
  reportPreview: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 21, marginBottom: 10 },
  reportActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  smallBtn: {
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)',
  },
  dangerBtn: { borderColor: 'rgba(240,149,149,0.4)', backgroundColor: 'rgba(240,149,149,0.08)' },
  smallBtnText: { fontSize: 14, fontWeight: '600', color: '#C4B0D8' },
  hint: { fontSize: 13, color: '#8878A8', fontStyle: 'italic', textAlign: 'center', marginTop: 8 },
  pulseRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  pulseCard: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    paddingVertical: 13, alignItems: 'center',
  },
  pulseValue: { fontSize: 20, color: '#F5D5E0', fontFamily: theme.fonts.serif },
  pulseLabel: { fontSize: 9.5, fontWeight: '600', color: '#8878A8', letterSpacing: 0.8, marginTop: 3 },
  instrChip: {
    flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  instrChipOn: { backgroundColor: 'rgba(232,200,138,0.16)', borderColor: 'rgba(232,200,138,0.45)' },
  instrChipText: { fontSize: 14, fontWeight: '700', color: '#8878A8' },
  mediaPick: {
    borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(232,200,138,0.4)',
    paddingVertical: 14, alignItems: 'center', marginBottom: 10,
    backgroundColor: 'rgba(232,200,138,0.05)',
  },
  mediaPickText: { fontSize: 14, fontWeight: '600', color: '#E8C88A' },
});
