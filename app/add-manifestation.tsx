import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { useApp } from '../contexts/AppContext';
import { useToast } from '../contexts/ToastContext';
import { SignType } from '../services/mockData';
import GradientScreen from '../components/GradientScreen';
import ImageField from '../components/ImageField';
import ImageDisplay from '../components/ImageDisplay';
import CelebrationModal from '../components/CelebrationModal';
import { formatShortDate } from '../utils/dateHelpers';
import { F, C, Moon, Spark, Ornament } from '../components/rd';
import { kit, TopBar, CircleBtn, PrimaryBtn, GoldBtn, Quill, SIGN_ICON, SIGN_LABEL, SIGN_COLOR, nightOf, nightsBetween, shortDate, phaseName, dayPlanet } from '../components/rd/kit';
import { findAskForRitual } from '../services/asks';
import Svg, { Path, Circle, Defs, RadialGradient, Stop, Text as SvgText, TextPath } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';

const SIGN_TYPES: { key: SignType; emoji: string; label: string; desc: string; color: string }[] = [
  { key: 'dream',         emoji: '🌙', label: 'Dream',            desc: 'A dream that felt connected',   color: '#6667AB' },
  { key: 'omen',          emoji: '🦅', label: 'Omen',             desc: 'A sign in nature or the world', color: '#C9A0DC' },
  { key: 'encounter',     emoji: '👁️',  label: 'Encounter',        desc: 'A meaningful meeting or event', color: '#4EA8DE' },
  { key: 'symbol',        emoji: '◆',  label: 'Symbol',           desc: 'A recurring image or motif',    color: '#F7EEF9' },
  { key: 'number',        emoji: '🔢', label: 'Repeated Number',  desc: 'Numbers showing up in pattern', color: '#B8B0E8' },
  { key: 'synchronicity', emoji: '✨', label: 'Synchronicity',    desc: 'A meaningful coincidence',      color: '#7ED4A8' },
];

export default function AddManifestationScreen() {
  const { ritualId, mode } = useLocalSearchParams<{ ritualId: string; mode?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { rituals, manifestations, addManifestationResult, unspillManifestation } = useApp();
  const { showToast } = useToast();

  const ritual = rituals.find(r => r.id === ritualId);
  // The ask this ritual is cast toward (series/group, its own, or the open ask with the same words)
  const manif = findAskForRitual(ritual, manifestations);

  const isSpillMode = mode === 'spill';
  const [isSpilling, setIsSpilling] = useState(isSpillMode);
  const [selectedSign, setSelectedSign] = useState<SignType | null>(null);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [showCelebration, setShowCelebration] = useState(false);

  const canSave = description.trim().length > 0 && (isSpilling || selectedSign !== null);

  const handleSave = () => {
    if (!canSave || !ritualId) {
      // Show specific error messages for what's missing
      if (!description.trim()) {
        showToast('Please describe the sign or manifestation', 'error', { duration: 4000 });
      } else if (!isSpilling && selectedSign === null) {
        showToast('Please select a type of sign', 'error', { duration: 4000 });
      }
      return;
    }

    try {
      if (!manif) {
        showToast('No manifestation record found for this ritual', 'error', { duration: 4000 });
        return;
      }
      const type = isSpilling ? 'manifested' : 'sign';
      const signType = isSpilling ? undefined : (selectedSign ?? undefined);
      addManifestationResult(ritualId, description.trim(), new Date().toISOString(), type, signType, imageUrl, manif.id);

      if (isSpilling) {
        // Show celebration modal instead of immediately going back
        setShowCelebration(true);
      } else {
        // For regular signs, just go back with success feedback
        showToast('Sign recorded! ✨', 'success');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.back();
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to save. Please try again.';
      showToast(errorMessage, 'error', { duration: 4000 });
      console.error('[handleSave] Error:', error);
    }
  };

  const handleCelebrationClose = () => {
    setShowCelebration(false);
    router.back();
  };

  if (!ritual) {
    return (
      <GradientScreen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sans, color: theme.textSecondary, fontSize: 16 }}>Ritual not found</Text>
          <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
            <Text style={{ fontFamily: F.sansSemi, color: theme.primary }}>Go back</Text>
          </Pressable>
        </View>
      </GradientScreen>
    );
  }

  // If manifestation doesn't exist, show message that user needs to create ritual with tangible outcome first
  if (!manif) {
    return (
      <GradientScreen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontFamily: F.sans, color: theme.textSecondary, fontSize: 16, textAlign: 'center', marginBottom: 16 }}>
            No manifestation found for this ritual
          </Text>
          <Text style={{ fontFamily: F.sans, color: theme.textMuted, fontSize: 14, textAlign: 'center', marginBottom: 24 }}>
            Manifestations are created automatically when you log a ritual completion
          </Text>
          <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
            <Text style={{ fontFamily: F.sansSemi, color: theme.primary }}>Go back</Text>
          </Pressable>
        </View>
      </GradientScreen>
    );
  }

  // ─── Redesign ──────────────────────────────────────────────────────────────
  const prevSigns = [...manif.results].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const nightsOpen = nightsBetween(manif.createdAt, new Date());
  const ritualCount = rituals.filter(r => r.name === manif.ritualName).length || 1;
  const now = new Date();

  return (
    <GradientScreen>
      <TopBar
        left={<CircleBtn icon="close" onPress={() => router.back()} label="Close" />}
        title={isSpilling ? undefined : 'Log a sign'}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {isSpilling ? (
            <View>
              <SealedAsk intention={manif.intention} askedAt={manif.createdAt} now={now} />
              <AskThread askedAt={manif.createdAt} now={now} signs={manif.results.filter(r => r.type === 'sign')} />
            </View>
          ) : (
            <View style={sg.intentCard}>
              <Text style={sg.cap}>INTENTION</Text>
              <Text style={sg.intent}>“{manif.intention}”</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <View style={[sg.dot, { backgroundColor: C.done }]} />
                <Text style={sg.intentMeta}>{manif.ritualName} · asked {shortDate(manif.createdAt)} · {nightsOpen} night{nightsOpen === 1 ? '' : 's'}</Text>
              </View>
            </View>
          )}

          {!isSpilling ? (
            <>
              <Ornament label="What kind of sign?" style={sg.orn} />
              <View style={sg.grid}>
                {SIGN_TYPES.map(s => {
                  const on = selectedSign === s.key;
                  const col = SIGN_COLOR[s.key] || C.lavender;
                  return (
                    <Pressable key={s.key} style={[sg.tile, on ? { borderColor: col, backgroundColor: col + '18' } : null]} onPress={() => { setSelectedSign(on ? null : s.key); Haptics.selectionAsync(); }}>
                      <View style={[sg.tileIcon, on ? { backgroundColor: col + '22' } : null]}>
                        <MaterialIcons name={SIGN_ICON[s.key] || 'auto-awesome'} size={24} color={col} />
                      </View>
                      <Text style={sg.tileLabel}>{s.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {selectedSign ? <Text style={[sg.tileDesc, { color: SIGN_COLOR[selectedSign] || C.lavender }]}>{SIGN_TYPES.find(s => s.key === selectedSign)?.desc}</Text> : null}
            </>
          ) : null}

          <Text style={sg.label}>{isSpilling ? 'HOW DID IT ARRIVE?' : 'WHAT DID YOU WITNESS?'}</Text>
          <TextInput style={[kit.input, { minHeight: 130 }]} value={description} onChangeText={setDescription}
            placeholder={isSpilling ? 'What came into being, and how it arrived...' : 'What did you notice? When? Why does it feel connected?'}
            placeholderTextColor={C.placeholder} multiline textAlignVertical="top" />
          {!isSpilling ? (
            <View style={sg.tonight}><Moon size={18} date={nightOf(now)} /><Text style={sg.tonightText}>Tonight · {phaseName(nightOf(now)).toLowerCase()} · {dayPlanet(now).name}'s day</Text></View>
          ) : null}

          <View style={{ marginTop: 18 }}>
            <ImageField imageUrl={imageUrl} onImageChange={setImageUrl} fieldLabel="A photo" uploadLabel="+ Add a photo" showCameraOption={true} previewSize={200} />
          </View>

          {!isSpilling && prevSigns.length > 0 ? (
            <>
              <Ornament label="Previous signs" style={sg.orn} />
              {prevSigns.map((r, i) => {
                const passed = r.type === 'manifested';
                return (
                  <View key={r.id} style={[sg.prev, i === 0 ? { borderTopWidth: 1 } : null]}>
                    {passed ? <Spark size={16} color={C.gold} /> : <MaterialIcons name={SIGN_ICON[r.signType || 'symbol'] || 'auto-awesome'} size={18} color={SIGN_COLOR[r.signType || 'symbol'] || C.lavender} />}
                    <View style={{ flex: 1 }}>
                      <Text style={sg.prevNote} numberOfLines={2}>{r.note}</Text>
                      <Text style={sg.prevMeta}>{passed ? 'Came to pass' : (SIGN_LABEL[r.signType || 'symbol'] || 'Sign')} · {shortDate(r.date)}</Text>
                    </View>
                    <Moon size={18} date={nightOf(r.date)} />
                  </View>
                );
              })}
            </>
          ) : null}
        </ScrollView>
        <View style={[kit.footer, { paddingBottom: insets.bottom + 12 }]}>
          {isSpilling ? (
            <View style={{ flex: 1, gap: 6 }}>
              <PrimaryBtn label="Seal it in my journal" icon={<Quill size={16} color={C.ink} />} onPress={handleSave} disabled={!canSave} />
              <Pressable onPress={() => (isSpillMode ? router.back() : setIsSpilling(false))} style={{ alignItems: 'center', paddingVertical: 10 }}>
                <Text style={sg.notNow}>{isSpillMode ? 'Not now' : 'Back to logging a sign'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <PrimaryBtn label="Save sign" icon={<MaterialIcons name="check" size={18} color={C.ink} />} onPress={handleSave} disabled={!canSave} style={{ flex: 1 }} />
              {manif.status !== 'spilled' ? (
                <GoldBtn label="Mark granted" icon={<MaterialIcons name="star-outline" size={18} color={C.goldPale} />} onPress={() => { setIsSpilling(true); Haptics.selectionAsync(); }} style={{ flex: 1.15 }} />
              ) : null}
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Spilled Celebration Modal */}
      <CelebrationModal
        visible={showCelebration}
        ritualName={ritual.name}
        daysActive={Math.ceil(
          (new Date().getTime() - new Date(manif.createdAt).getTime()) / (1000 * 60 * 60 * 24)
        )}
        signsLogged={manif.results.filter(r => r.type === 'sign').length}
        onClose={handleCelebrationClose}
        onUndo={() => {
          if (manif) {
            unspillManifestation(manif.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        }}
      />
    </GradientScreen>
  );
}

// ─── "It came to pass": the ask on aged parchment, sealed in wax ─────────────
const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
function SealedAsk({ intention, askedAt, now }: { intention: string; askedAt: string; now: Date }) {
  const nights = nightsBetween(askedAt, now);
  const nightsText = nights === 0 ? 'the same night' : nights === 1 ? 'one night later' : `${NUM_WORDS[nights] || nights} nights later`;
  return (
    <View style={pc.wrap}>
      <LinearGradient colors={['#F6E9CC', '#E9D5A8', '#CDB27C']} locations={[0, 0.55, 1]} start={{ x: 0.2, y: 0 }} end={{ x: 0.9, y: 1 }} style={pc.paper}>
        <Text style={pc.cap}>THE ASK · {shortDate(askedAt).toUpperCase()}</Text>
        <Text style={pc.ask}>“{intention}”</Text>
        <LinearGradient colors={['rgba(90,60,20,0.45)', 'rgba(90,60,20,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={pc.rule} />
        <Text style={pc.sub}>Asked under a {phaseName(nightOf(askedAt)).toLowerCase()}.{'\n'}Answered under a {phaseName(nightOf(now)).toLowerCase().replace(/ (crescent|gibbous)$/, '')} moon,{'\n'}{nightsText}.</Text>
      </LinearGradient>
      <View style={pc.seal} pointerEvents="none"><WaxSeal size={104} /></View>
    </View>
  );
}

function WaxSeal({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 104 104">
      <Defs>
        <RadialGradient id="wax" cx="40%" cy="35%" r="70%">
          <Stop offset="0" stopColor="#B8475E" />
          <Stop offset="0.6" stopColor="#8A2440" />
          <Stop offset="1" stopColor="#5A1228" />
        </RadialGradient>
        <Path id="sealRing" d="M52 52 m-32 0 a32 32 0 1 1 64 0 a32 32 0 1 1 -64 0" />
      </Defs>
      <Path d="M52 4 C62 6 66 2 74 8 C82 12 90 12 94 22 C98 30 102 34 100 44 C99 54 104 60 98 70 C94 78 94 86 84 92 C76 98 70 102 60 100 C50 99 44 104 34 98 C26 94 18 94 12 84 C6 76 2 70 4 60 C5 50 0 44 6 34 C10 26 10 18 20 12 C28 6 34 2 44 4 Z" fill="url(#wax)" />
      <Circle cx={52} cy={52} r={38} fill="none" stroke="rgba(255,210,210,0.28)" strokeWidth={1.2} />
      <SvgText fontFamily={F.displaySemi} fontSize={10.5} letterSpacing={3} fill="rgba(255,226,226,0.85)">
        <TextPath href="#sealRing" startOffset="0">GRANTED ✦ GRANTED ✦</TextPath>
      </SvgText>
      <Path transform="translate(52 52) scale(2.1)" d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill="#F7D9D9" opacity={0.9} />
    </Svg>
  );
}

const THREAD_LABEL: Record<string, string> = { number: 'Number', synchronicity: 'Synchronicity', dream: 'Dream', omen: 'Omen', encounter: 'Encounter', symbol: 'Symbol' };
function AskThread({ askedAt, now, signs }: { askedAt: string; now: Date; signs: { id: string; date: string; signType?: string }[] }) {
  const recent = [...signs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(-3);
  const pts = [
    { key: 'asked', label: 'Asked', date: askedAt, color: C.textMuted, end: false },
    ...recent.map(sg => ({ key: sg.id, label: THREAD_LABEL[sg.signType || 'symbol'] || 'Sign', date: sg.date, color: SIGN_COLOR[sg.signType || 'symbol'] || C.lavender, end: false })),
    { key: 'granted', label: 'Granted', date: now.toISOString(), color: C.gold, end: true },
  ];
  return (
    <View style={pc.thread}>
      <LinearGradient colors={['rgba(227,201,138,0.25)', C.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={pc.threadLine} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {pts.map(p => (
          <View key={p.key} style={pc.threadPt}>
            <View style={pc.threadDotWrap}>
              {p.end ? <Spark size={16} /> : <View style={[pc.threadDot, { backgroundColor: p.color, shadowColor: p.color }]} />}
            </View>
            <Text style={[pc.threadLbl, p.end ? { color: C.gold } : null]} numberOfLines={1}>{p.label}</Text>
            <Text style={pc.threadDate}>{shortDate(p.date)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const pc = StyleSheet.create({
  wrap: { marginTop: 8, marginHorizontal: 4, marginBottom: 6 },
  paper: { borderRadius: 6, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 34, transform: [{ rotate: '-1deg' }], shadowColor: '#0A0419', shadowOpacity: 0.55, shadowRadius: 20, shadowOffset: { width: 0, height: 18 }, elevation: 8 },
  cap: { fontFamily: F.sansSemi, fontSize: 10, letterSpacing: 1.8, color: '#8A6A3A' },
  ask: { fontFamily: F.displayItalic, fontSize: 36, lineHeight: 40, color: '#3A2410', marginTop: 10, paddingRight: 12 },
  rule: { height: 1, marginTop: 16, marginBottom: 12 },
  sub: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 22, color: '#5A3E1C', paddingRight: 56 },
  seal: { position: 'absolute', right: -14, bottom: -38, transform: [{ rotate: '-12deg' }] },
  thread: { marginTop: 48, paddingHorizontal: 2 },
  threadLine: { position: 'absolute', left: 26, right: 26, top: 9, height: 1 },
  threadPt: { width: 64, alignItems: 'center' },
  threadDotWrap: { height: 18, alignItems: 'center', justifyContent: 'center' },
  threadDot: { width: 8, height: 8, borderRadius: 4, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  threadLbl: { fontFamily: F.sans, fontSize: 11, color: C.textSoft, marginTop: 8, letterSpacing: 0.3 },
  threadDate: { fontFamily: F.sans, fontSize: 10.5, color: C.cap, marginTop: 1 },
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: F.sansSemi, fontSize: 17, color: theme.textPrimary },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: theme.radius.sm },
  saveBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: theme.background },
  saveBtnTextDisabled: { color: theme.textMuted },

  intentionCard: { backgroundColor: theme.primary + '10', borderLeftWidth: 3, borderLeftColor: theme.primary, borderRadius: 12, padding: 14, marginTop: 18, marginBottom: 4 },
  intentionLabel: { fontFamily: F.sansSemi, fontSize: 9, color: theme.primary, letterSpacing: 1, marginBottom: 6 },
  intentionText: { fontFamily: F.displayItalic, fontSize: 17, color: theme.textPrimary, lineHeight: 24 },
  ritualNameSmall: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted, marginTop: 6 },
  ritualImageContainer: { alignItems: 'center', marginTop: 14, marginBottom: 16 },

  modeToggleRow: { flexDirection: 'row', backgroundColor: theme.surfaceLight, borderRadius: 12, padding: 3, marginTop: 18, marginBottom: 4 },
  modeToggle: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  modeToggleActive: { backgroundColor: theme.surface },
  modeToggleSpillActive: { backgroundColor: '#7ED4A820' },
  modeToggleText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textMuted },
  modeToggleTextActive: { color: theme.textPrimary },
  modeToggleSpillText: { color: '#7ED4A8' },

  sectionLabel: { fontFamily: F.sansSemi, fontSize: 11, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 22, marginBottom: 10 },

  signGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  signTile: { width: '47%', borderWidth: 1.5, borderRadius: 12, padding: 12, gap: 4 },
  signTileEmoji: { fontFamily: F.sans, fontSize: 22 },
  signTileLabel: { fontFamily: F.sansSemi, fontSize: 13 },
  signTileDesc: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted, lineHeight: 15 },

  spillInfo: { alignItems: 'center', paddingVertical: 20, gap: 6 },
  spillInfoEmoji: { fontFamily: F.sans, fontSize: 40 },
  spillInfoTitle: { fontFamily: F.sansSemi, fontSize: 17, color: '#7ED4A8' },
  spillInfoDesc: { fontFamily: F.display, fontSize: 15, color: theme.textSecondary, textAlign: 'center', lineHeight: 22, paddingHorizontal: 20 },

  textArea: { fontFamily: F.sans, backgroundColor: theme.surface, borderRadius: 12, padding: 14, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border, minHeight: 140, paddingTop: 14, lineHeight: 22 },

  prevEntry: { borderLeftWidth: 2, paddingLeft: 12, paddingVertical: 10, paddingRight: 4, marginBottom: 8 },
  prevEntryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  prevEntryType: { fontFamily: F.sansSemi, fontSize: 11, letterSpacing: 0.3 },
  prevEntryDate: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted },
  prevEntryNote: { fontFamily: F.display, fontSize: 15, color: theme.textPrimary, lineHeight: 20 },
});

const sg = StyleSheet.create({
  intentCard: { borderRadius: 24, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.62)', padding: 20, marginTop: 4 },
  cap: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: C.goldDeep },
  intent: { fontFamily: F.displayItalic, fontSize: 28, lineHeight: 34, color: C.textStrong, marginTop: 8 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  intentMeta: { fontFamily: F.sans, fontSize: 13, color: C.textSoft, flex: 1 },
  orn: { marginTop: 28, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 8, paddingVertical: 18, borderRadius: 20, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: 'rgba(30,15,60,0.55)' },
  tileIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontFamily: F.display, fontSize: 17, color: C.textStrong, textAlign: 'center' },
  tileDesc: { fontFamily: F.displayItalic, fontSize: 16, textAlign: 'center', marginTop: 12 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: C.cap, marginTop: 26, marginBottom: 12 },
  tonight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  tonightText: { fontFamily: F.sans, fontSize: 13, color: C.textSoft },
  prev: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.hair },
  prevNote: { fontFamily: F.display, fontSize: 18, color: C.textStrong },
  prevMeta: { fontFamily: F.sans, fontSize: 12.5, color: C.textMuted, marginTop: 2 },
  passPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(227,201,138,0.55)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  passPillText: { fontFamily: F.sans, fontSize: 12, color: C.goldPale },
  passTitle: { fontFamily: F.displayItalic, fontSize: 38, lineHeight: 44, color: C.textStrong, textAlign: 'center', marginTop: 14 },
  passSub: { fontFamily: F.displayItalic, fontSize: 17, lineHeight: 23, color: C.textSoft, textAlign: 'center', marginTop: 8, paddingHorizontal: 12 },
  passStats: { flexDirection: 'row', gap: 36, marginTop: 20 },
  passStat: { alignItems: 'center' },
  passVal: { fontFamily: F.display, fontSize: 30, color: C.textStrong },
  passLbl: { fontFamily: F.sansMedium, fontSize: 9.5, letterSpacing: 1.5, color: C.cap },
  notNow: { fontFamily: F.sans, fontSize: 14, color: C.textSoft },
});
