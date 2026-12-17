import React, { useMemo, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, Platform, KeyboardAvoidingView, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../../components/CircleIcon';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Audio, Video, ResizeMode } from 'expo-av';
import { theme } from '../../constants/theme';
import StarField from '../../components/StarField';
import { useCircle, timeAgo } from '../../services/communityStore';

const GOLD = '#E8C88A';
const MUTED = '#8878A8';

export default function CircleChallengeScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    challenges, meId, myCheckins, reflections, profiles,
    toggleJoinChallenge, logCheckin, addReflection, shareReflection, deleteReflection, finishChallenge,
  } = useCircle();

  const [checkinNote, setCheckinNote] = useState('');
  const [showCheckinBox, setShowCheckinBox] = useState(false);
  const [reflectionDraft, setReflectionDraft] = useState('');
  const [reflectionShared, setReflectionShared] = useState(false);
  const [checkinsExpanded, setCheckinsExpanded] = useState(false);
  const [celebrate, setCelebrate] = useState<'off' | 'intro' | 'reflect'>('off');
  const [finalDraft, setFinalDraft] = useState('');
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const hydrated = useCircle(s => s.hydrated);
  const ch = challenges.find(c => c.id === id);

  const joined = !!(ch && meId && ch.memberIds.includes(meId));
  const completed = !!(ch && meId && ch.completedBy.includes(meId));
  const now = Date.now();
  const started = !!ch && new Date(ch.startsAt).getTime() <= now;
  const ended = !!ch && new Date(ch.endsAt).getTime() < now;
  const daysLeft = ch ? Math.max(0, Math.ceil((new Date(ch.endsAt).getTime() - now) / 86400_000)) : 0;
  const totalDays = ch ? ch.durationDays : 0;
  const daysElapsed = ch && started
    ? Math.min(totalDays, Math.floor((now - new Date(ch.startsAt).getTime()) / 86400_000) + 1)
    : 0;
  const currentDay = daysElapsed;

  const mine = ch ? myCheckins.filter(c => c.challengeId === ch.id).sort((a, b) => a.day - b.day) : [];
  const doneDays = new Set(mine.map(c => c.day));
  const missedCount = joined ? Array.from({ length: Math.max(0, daysElapsed - 1) }, (_, i) => i + 1).filter(d => !doneDays.has(d)).length : 0;
  const todayLogged = doneDays.has(currentDay);
  const finalReached = ended || (started && daysLeft <= 0);

  const dayCells = useMemo(() => Array.from({ length: totalDays }, (_, i) => {
    const d = i + 1;
    return {
      d,
      done: doneDays.has(d),
      missed: joined && d < currentDay && !doneDays.has(d),
      upcoming: d > daysElapsed,
    };
  }), [totalDays, daysElapsed, currentDay, joined, mine.length]);

  if (!ch) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: MUTED }}>{hydrated ? 'This challenge has drifted away.' : 'Gathering the circle...'}</Text>
      </View>
    );
  }

  const chReflections = reflections
    .filter(r => r.challengeId === ch.id && (r.shared || r.userId === meId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const progressPct = started ? Math.min(100, Math.round((daysElapsed / Math.max(1, totalDays)) * 100)) : 0;
  const meta = ended ? `Finished · ${ch.memberIds.length} joined`
    : started ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left · ${ch.memberIds.length} joined`
    : `Starts soon · ${ch.memberIds.length} joined`;

  const instructionLines = (ch.instructions || ch.description).split('\n').filter(l => l.trim());

  const toggleAudio = async () => {
    if (!ch.mediaUrl) return;
    Haptics.selectionAsync();
    if (sound) {
      if (audioPlaying) { await sound.pauseAsync(); setAudioPlaying(false); }
      else { await sound.playAsync(); setAudioPlaying(true); }
      return;
    }
    const { sound: snd } = await Audio.Sound.createAsync({ uri: ch.mediaUrl });
    setSound(snd);
    await snd.playAsync();
    setAudioPlaying(true);
    snd.setOnPlaybackStatusUpdate(st => { if ((st as any).didJustFinish) setAudioPlaying(false); });
  };

  const doLogToday = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await logCheckin(ch.id, currentDay, checkinNote);
    setCheckinNote('');
    setShowCheckinBox(false);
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
              <CircleIcon name="arrow-left" size={20} color={MUTED} />
            </Pressable>
            <Text style={styles.topTitle}>Challenge</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {/* Hero */}
            <View style={styles.hero}>
              <Text style={{ fontSize: 34, marginBottom: 8 }}>{ch.emoji}</Text>
              <Text style={styles.heroTitle}>{ch.title}</Text>
              <Text style={styles.heroMeta}>{meta}</Text>
              {started ? (
                <View style={styles.heroProgressBg}>
                  <LinearGradient colors={[GOLD, '#C9A0DC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={[styles.heroProgressFill, { width: `${progressPct}%` }]} />
                </View>
              ) : null}
            </View>

            {!joined && !ended ? (
              <Pressable style={styles.goldBtn} onPress={() => { Haptics.selectionAsync(); toggleJoinChallenge(ch.id); }}>
                <Text style={styles.goldBtnText}>Join this challenge</Text>
              </Pressable>
            ) : null}

            {/* How it works */}
            <Text style={styles.sectionLabel}>
              {ch.instructionType === 'audio' ? '🎙 ' : ch.instructionType === 'video' ? '🎬 ' : '✎ '}HOW IT WORKS
            </Text>
            <View style={styles.card}>
              {instructionLines.map((line, i) => {
                const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('• ');
                return (
                  <Text key={i} style={[styles.instructionLine, isBullet && styles.instructionBullet]}>
                    {isBullet ? `•  ${line.trim().replace(/^[-•]\s*/, '')}` : line.trim()}
                  </Text>
                );
              })}
              {ch.instructionType === 'audio' ? (
                ch.mediaUrl ? (
                  <Pressable style={styles.mediaRow} onPress={toggleAudio}>
                    <CircleIcon name={audioPlaying ? 'pause' : 'play'} size={28} color={GOLD} />
                    <Text style={styles.mediaText}>Audio instructions attached</Text>
                  </Pressable>
                ) : <Text style={styles.mediaSoon}>Audio instructions coming soon.</Text>
              ) : null}
              {ch.instructionType === 'video' ? (
                ch.mediaUrl ? (
                  <Video source={{ uri: ch.mediaUrl }} useNativeControls resizeMode={ResizeMode.CONTAIN} style={styles.video} />
                ) : <Text style={styles.mediaSoon}>Video walkthrough coming soon.</Text>
              ) : null}
            </View>

            {joined && started ? (
              <>
                {/* Progress */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 10 }}>
                  <Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 0 }]}>YOUR PROGRESS</Text>
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => { Haptics.selectionAsync(); toggleJoinChallenge(ch.id); }}>
                    <Text style={styles.leaveLink}>Leave challenge</Text>
                  </Pressable>
                </View>
                <View style={styles.statRow}>
                  <View style={styles.statCard}><Text style={[styles.statValue, { color: GOLD }]}>{mine.length}</Text><Text style={styles.statLabel}>DAYS DONE</Text></View>
                  <View style={styles.statCard}><Text style={styles.statValue}>{totalDays}</Text><Text style={styles.statLabel}>TOTAL DAYS</Text></View>
                  <View style={styles.statCard}><Text style={[styles.statValue, { color: '#E88898' }]}>{missedCount}</Text><Text style={styles.statLabel}>MISSED</Text></View>
                </View>

                {/* Log today / complete */}
                {completed ? (
                  <View style={[styles.goldBtn, { backgroundColor: 'rgba(126,212,168,0.15)', borderWidth: 1, borderColor: 'rgba(126,212,168,0.4)' }]}>
                    <Text style={[styles.goldBtnText, { color: '#7ED4A8' }]}>🎉 Challenge complete</Text>
                  </View>
                ) : finalReached ? (
                  <Pressable style={styles.goldBtn} onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); setCelebrate('intro'); }}>
                    <Text style={styles.goldBtnText}>🎉 Complete the challenge</Text>
                  </Pressable>
                ) : todayLogged ? (
                  <View style={[styles.goldBtn, { backgroundColor: 'rgba(232,200,138,0.14)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.35)' }]}>
                    <Text style={[styles.goldBtnText, { color: GOLD }]}>🕯 Day {currentDay} logged</Text>
                  </View>
                ) : showCheckinBox ? (
                  <View style={styles.checkinBox}>
                    <TextInput
                      style={styles.checkinInput}
                      value={checkinNote}
                      onChangeText={setCheckinNote}
                      placeholder="A line about today (optional)..."
                      placeholderTextColor={MUTED}
                      multiline
                    />
                    <Pressable style={styles.goldBtn} onPress={doLogToday}>
                      <Text style={styles.goldBtnText}>🕯 Log day {currentDay}</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.goldBtn} onPress={() => { Haptics.selectionAsync(); setShowCheckinBox(true); }}>
                    <Text style={styles.goldBtnText}>🕯 Log today</Text>
                  </Pressable>
                )}

                {/* Day grid */}
                <View style={styles.dayGrid}>
                  {dayCells.map(cell => (
                    <View key={cell.d} style={[styles.dayCell, cell.missed && styles.dayCellMissed]}>
                      {cell.done ? (
                        <LinearGradient colors={['#7ED4A8', GOLD]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dayCellDone}>
                          <Text style={styles.dayNumDone}>{cell.d}</Text>
                        </LinearGradient>
                      ) : (
                        <Text style={[styles.dayNum, cell.missed && { color: '#E88898' }, cell.upcoming && { opacity: 0.35 }]}>{cell.d}</Text>
                      )}
                    </View>
                  ))}
                </View>
                <View style={styles.legend}>
                  <View style={[styles.legendDot, { backgroundColor: '#A8D48A' }]} /><Text style={styles.legendText}>Done</Text>
                  <View style={[styles.legendDot, { backgroundColor: '#E88898' }]} /><Text style={styles.legendText}>Missed</Text>
                  <View style={[styles.legendDot, { backgroundColor: 'rgba(255,255,255,0.25)' }]} /><Text style={styles.legendText}>Upcoming</Text>
                </View>

                {/* Check-ins */}
                <Text style={styles.sectionLabel}>MY CHECK-INS</Text>
                {mine.length === 0 ? (
                  <Text style={styles.quiet}>No check-ins yet. Today is a good day to begin.</Text>
                ) : (
                  <>
                    {(checkinsExpanded ? [...mine].reverse() : [...mine].reverse().slice(0, 3)).map(ci => (
                      <View key={ci.day} style={styles.checkinRow}>
                        <Text style={styles.checkinDay}>Day {ci.day}</Text>
                        <Text style={styles.checkinTime}> · {timeAgo(ci.createdAt)}</Text>
                        {ci.note ? <Text style={styles.checkinNote}>{ci.note}</Text> : null}
                      </View>
                    ))}
                    {mine.length > 3 ? (
                      <Pressable onPress={() => setCheckinsExpanded(v => !v)} style={{ alignItems: 'center', paddingVertical: 8 }}>
                        <Text style={styles.moreLink}>{checkinsExpanded ? 'Show less' : `Show ${mine.length - 3} more`}</Text>
                      </Pressable>
                    ) : null}
                  </>
                )}

                {/* Reflections */}
                <Text style={styles.sectionLabel}>REFLECTIONS</Text>
                <View style={styles.card}>
                  <TextInput
                    style={styles.checkinInput}
                    value={reflectionDraft}
                    onChangeText={setReflectionDraft}
                    placeholder="What are you noticing as this unfolds?"
                    placeholderTextColor={MUTED}
                    multiline
                  />
                  <Pressable style={styles.shareRow} onPress={() => { Haptics.selectionAsync(); setReflectionShared(v => !v); }}>
                    <View style={[styles.checkbox, reflectionShared && styles.checkboxOn]}>
                      {reflectionShared ? <Text style={{ color: '#2A1F0A', fontSize: 13, fontWeight: '700' }}>✓</Text> : null}
                    </View>
                    <Text style={styles.shareText}>Your reflections are private by default — if you want to share this with the circle, you can!</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.goldBtn, !reflectionDraft.trim() && { opacity: 0.4 }]}
                    disabled={!reflectionDraft.trim()}
                    onPress={async () => {
                      Haptics.selectionAsync();
                      await addReflection(ch.id, reflectionDraft, reflectionShared);
                      setReflectionDraft(''); setReflectionShared(false);
                    }}
                  >
                    <Text style={styles.goldBtnText}>Add reflection</Text>
                  </Pressable>
                </View>

                {chReflections.map(r => {
                  const isMine = r.userId === meId;
                  const authorName = isMine ? 'You' : (profiles.find(p => p.id === r.userId)?.craftName || 'Someone in the shadows');
                  return (
                    <View key={r.id} style={styles.reflectionRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.reflectionAuthor}>{authorName}</Text>
                        <Text style={styles.reflectionPrivacy}>{r.shared ? 'shared' : '🔒 private'}</Text>
                        <Text style={[styles.checkinTime, { marginLeft: 'auto' }]}>{timeAgo(r.createdAt)}</Text>
                      </View>
                      <Text style={styles.reflectionBody}>"{r.text}"</Text>
                      {isMine ? (
                        <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
                          {!r.shared ? (
                            <Pressable onPress={() => { Haptics.selectionAsync(); shareReflection(r.id); }}>
                              <Text style={styles.moreLink}>Share with circle</Text>
                            </Pressable>
                          ) : null}
                          <Pressable onPress={() => { Haptics.selectionAsync(); deleteReflection(r.id); }}>
                            <Text style={[styles.moreLink, { color: '#E88898' }]}>Delete</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Completion ceremony */}
        <Modal visible={celebrate !== 'off'} transparent animationType="fade" onRequestClose={() => setCelebrate('off')}>
          <View style={styles.celebrateBackdrop}>
            {celebrate === 'intro' ? (
              <View style={styles.celebrateSheet}>
                <Text style={{ fontSize: 52, textAlign: 'center' }}>🎉</Text>
                <Text style={styles.celebrateTitle}>You did it!</Text>
                <Text style={styles.celebrateSub}>{mine.length} of {totalDays} days done · {ch.title}</Text>
                <Pressable style={styles.goldBtn} onPress={() => { Haptics.selectionAsync(); setCelebrate('reflect'); }}>
                  <Text style={styles.goldBtnText}>Continue</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.celebrateSheet}>
                <Text style={styles.celebrateTitle}>One last reflection</Text>
                <Text style={styles.celebrateSub}>What did this challenge give you?</Text>
                <TextInput
                  style={[styles.checkinInput, { minHeight: 90 }]}
                  value={finalDraft}
                  onChangeText={setFinalDraft}
                  placeholder="It gave me..."
                  placeholderTextColor={MUTED}
                  multiline
                  autoFocus
                />
                <Text style={styles.finalNote}>🕯 This closing reflection is shared with the circle</Text>
                <Pressable
                  style={[styles.goldBtn, !finalDraft.trim() && { opacity: 0.4 }]}
                  disabled={!finalDraft.trim()}
                  onPress={async () => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    await addReflection(ch.id, finalDraft, true, true);
                    finishChallenge(ch.id);
                    setCelebrate('off');
                  }}
                >
                  <Text style={styles.goldBtnText}>Share and finish</Text>
                </Pressable>
                <Pressable style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => { finishChallenge(ch.id); setCelebrate('off'); }}>
                  <Text style={styles.moreLink}>Skip for now</Text>
                </Pressable>
              </View>
            )}
          </View>
        </Modal>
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
  topTitle: { fontSize: 15, fontWeight: '600', color: '#C4B0D8' },

  hero: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 18,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.2)',
    padding: 18, alignItems: 'center', marginBottom: 14,
  },
  heroTitle: { fontSize: 22, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif, textAlign: 'center' },
  heroMeta: { fontSize: 14, color: MUTED, marginTop: 4, marginBottom: 12 },
  heroProgressBg: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden', alignSelf: 'stretch' },
  heroProgressFill: { height: '100%', borderRadius: 3 },

  sectionLabel: { fontSize: 12, fontWeight: '600', color: MUTED, letterSpacing: 1.4, marginTop: 18, marginBottom: 10 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', padding: 15,
  },
  instructionLine: { fontSize: 15, color: '#E9DCF2', lineHeight: 23, marginBottom: 6 },
  instructionBullet: { paddingLeft: 6 },
  mediaRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10,
    backgroundColor: 'rgba(232,200,138,0.08)', borderRadius: 12, padding: 10,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.25)',
  },
  mediaText: { fontSize: 15, fontWeight: '600', color: GOLD },
  mediaSoon: { fontSize: 14, color: MUTED, fontStyle: 'italic', marginTop: 10 },
  video: { width: '100%', height: 200, borderRadius: 12, marginTop: 10, backgroundColor: '#000' },

  leaveLink: { fontSize: 13, color: MUTED, textDecorationLine: 'underline' },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statCard: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    paddingVertical: 14, alignItems: 'center',
  },
  statValue: { fontSize: 22, color: '#F5D5E0', fontFamily: theme.fonts.serif },
  statLabel: { fontSize: 10, fontWeight: '600', color: MUTED, letterSpacing: 1, marginTop: 3 },

  goldBtn: { backgroundColor: GOLD, borderRadius: 13, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  goldBtnText: { fontSize: 15, fontWeight: '700', color: '#2A1F0A' },

  checkinBox: { gap: 10 },
  checkinInput: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.28)',
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 60,
    fontSize: 15, color: '#F5D5E0', textAlignVertical: 'top', marginBottom: 10,
  },

  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  dayCell: {
    width: '12.6%', aspectRatio: 1, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  dayCellMissed: { backgroundColor: 'rgba(232,136,152,0.07)', borderColor: 'rgba(232,136,152,0.25)' },
  dayCellDone: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 14, fontWeight: '700', color: '#C4B0D8' },
  dayNumDone: { fontSize: 14, fontWeight: '700', color: '#2A1F0A' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 8 },
  legendText: { fontSize: 12, color: MUTED },

  quiet: { fontSize: 14, color: MUTED, fontStyle: 'italic' },
  checkinRow: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    padding: 12, marginBottom: 8,
  },
  checkinDay: { fontSize: 14, fontWeight: '700', color: GOLD },
  checkinTime: { fontSize: 13, color: MUTED },
  checkinNote: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 21, marginTop: 4 },
  moreLink: { fontSize: 14, color: MUTED, textDecorationLine: 'underline' },

  shareRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  checkbox: {
    width: 20, height: 20, borderRadius: 6, marginTop: 1,
    borderWidth: 1.5, borderColor: 'rgba(232,200,138,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: GOLD, borderColor: GOLD },
  shareText: { flex: 1, fontSize: 13, color: '#C4B0D8', lineHeight: 18 },

  reflectionRow: {
    backgroundColor: 'rgba(201,160,220,0.06)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.18)',
    padding: 13, marginTop: 8,
  },
  reflectionAuthor: { fontSize: 14, fontWeight: '700', color: '#DFC4EB' },
  reflectionPrivacy: { fontSize: 12, color: MUTED },
  reflectionBody: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, fontStyle: 'italic', lineHeight: 21, marginTop: 6 },

  celebrateBackdrop: { flex: 1, backgroundColor: 'rgba(10,5,25,0.85)', justifyContent: 'center', paddingHorizontal: 24 },
  celebrateSheet: {
    backgroundColor: '#241245', borderRadius: 20, padding: 22,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.3)',
  },
  celebrateTitle: { fontSize: 26, color: '#F5D5E0', fontFamily: theme.fonts.serif, textAlign: 'center', marginTop: 6, marginBottom: 6 },
  celebrateSub: { fontSize: 15, color: '#C4B0D8', textAlign: 'center', marginBottom: 18 },
  finalNote: { fontSize: 13, color: GOLD, fontStyle: 'italic', textAlign: 'center', marginBottom: 10 },
});
