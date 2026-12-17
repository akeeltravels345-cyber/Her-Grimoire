import React, { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle } from '../services/communityStore';
import { supabase } from '../services/supabaseClient';
import { useEffect } from 'react';

export default function CircleSettingsScreen() {
  const router = useRouter();
  const { myProfile, updateMyProfile, changePassword, signOut, sendFeedback } = useCircle();

  const [displayName, setDisplayName] = useState(myProfile?.craftName || '');
  const [password, setPassword] = useState('');
  const [accountNote, setAccountNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [fbKind, setFbKind] = useState<'issue' | 'idea'>('issue');
  const [fbText, setFbText] = useState('');
  const [fbNote, setFbNote] = useState<string | null>(null);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web' || !myProfile) return;
    supabase.from('profiles').select('push_enabled').eq('id', myProfile.id).maybeSingle()
      .then(({ data }) => setPushOn(data ? data.push_enabled !== false : true));
  }, [myProfile?.id]);

  const exit = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.topRow}>
            <Pressable onPress={exit} style={styles.backBtn} hitSlop={12}>
              <CircleIcon name="arrow-left" size={20} color="#8878A8" />
            </Pressable>
            <Text style={styles.topTitle}>Settings</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {/* Account */}
            <Text style={styles.sectionLabel}>ACCOUNT</Text>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>DISPLAY NAME</Text>
              <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholderTextColor="#8878A8" />
              <Text style={styles.fieldLabel}>CHANGE PASSWORD</Text>
              <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="Leave empty to keep" placeholderTextColor="#8878A8" />
              {accountNote ? <Text style={styles.note}>{accountNote}</Text> : null}
              <Pressable
                style={[styles.goldBtn, saving && { opacity: 0.5 }]}
                disabled={saving}
                onPress={async () => {
                  setSaving(true); setAccountNote(null);
                  let err = await updateMyProfile({ nickname: displayName });
                  if (!err && password.trim()) {
                    err = await changePassword(password.trim());
                    if (!err) { setAccountNote('Password updated.'); setPassword(''); }
                  }
                  if (err) setAccountNote(err);
                  else if (!password.trim()) setAccountNote('Saved.');
                  setSaving(false);
                }}
              >
                <Text style={styles.goldBtnText}>{saving ? 'Saving...' : 'Save changes'}</Text>
              </Pressable>
            </View>

            {/* Notifications */}
            <Text style={styles.sectionLabel}>NOTIFICATIONS</Text>
            <View style={styles.card}>
              {Platform.OS === 'web' ? (
                <Text style={styles.quiet}>Candles, replies, and new friends appear in your bell. Phone notifications arrive with the app-store version.</Text>
              ) : (
                <Pressable
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                  onPress={async () => {
                    if (!myProfile || pushOn === null) return;
                    const next = !pushOn; setPushOn(next); Haptics.selectionAsync();
                    await supabase.from('profiles').update({ push_enabled: next }).eq('id', myProfile.id);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>Phone notifications</Text>
                    <Text style={styles.quiet}>Candles, replies, new friends, and the daily question.</Text>
                  </View>
                  <View style={[styles.toggle, pushOn && styles.toggleOn]}><View style={[styles.knob, pushOn && { alignSelf: 'flex-end' }]} /></View>
                </Pressable>
              )}
            </View>

            {/* Privacy & safety */}
            <Text style={styles.sectionLabel}>PRIVACY & SAFETY</Text>
            <View style={styles.card}>
              <Text style={styles.quiet}>No one blocked. Anyone you block (from their post's ⋯ menu) will show up here, and their words disappear from your circle.</Text>
            </View>

            {/* About / feedback */}
            <Text style={styles.sectionLabel}>ABOUT</Text>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Tell the keepers</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {([['issue', '🪲 Report an issue'], ['idea', '✨ Suggest a feature']] as const).map(([k, label]) => (
                  <Pressable
                    key={k}
                    style={[styles.kindChip, fbKind === k && styles.kindChipOn]}
                    onPress={() => { Haptics.selectionAsync(); setFbKind(k); }}
                  >
                    <Text style={[styles.kindChipText, fbKind === k && { color: '#E8C88A' }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
                value={fbText}
                onChangeText={setFbText}
                placeholder={fbKind === 'issue' ? 'What went sideways?' : 'What would make the circle better?'}
                placeholderTextColor="#8878A8"
                multiline
              />
              {fbNote ? <Text style={[styles.note, { color: '#7ED4A8' }]}>{fbNote}</Text> : null}
              <Pressable
                style={[styles.goldBtn, !fbText.trim() && { opacity: 0.4 }]}
                disabled={!fbText.trim()}
                onPress={async () => {
                  const ok = await sendFeedback(fbKind, fbText);
                  if (ok) { setFbNote('Thank you — the keepers have received this. 🕯'); setFbText(''); }
                  else setFbNote('Something slipped. Try again in a moment.');
                }}
              >
                <Text style={styles.goldBtnText}>Send</Text>
              </Pressable>
            </View>

            <Pressable
              style={styles.signOut}
              onPress={async () => {
                // An anonymous identity has no way back in: warn before it is lost.
                let anonymous = false;
                try {
                  const { data } = await supabase.auth.getUser();
                  anonymous = !!(data.user as any)?.is_anonymous || !data.user?.email;
                } catch {}
                if (anonymous && !confirmLeave) {
                  setConfirmLeave(true);
                  return;
                }
                await signOut();
                router.replace('/(tabs)/community' as any);
              }}
            >
              <Text style={styles.signOutText}>
                {confirmLeave
                  ? 'Your Circle identity has no email attached, so signing out loses it for good. Tap again to leave anyway.'
                  : 'Leave quietly (sign out)'}
              </Text>
            </Pressable>
          </ScrollView>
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
  topTitle: { fontSize: 16, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif },
  sectionLabel: { fontSize: 10, fontWeight: '600', color: '#8878A8', letterSpacing: 1.4, marginTop: 16, marginBottom: 10 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', padding: 14,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif, marginBottom: 10 },
  fieldLabel: { fontSize: 9, fontWeight: '600', color: '#8878A8', letterSpacing: 1.2, marginBottom: 6, marginTop: 4 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.28)',
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10,
    fontSize: 14, color: '#F5D5E0',
  },
  note: { fontSize: 12, color: '#F09595', marginBottom: 8 },
  goldBtn: { backgroundColor: '#E8C88A', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  goldBtnText: { fontSize: 14, fontWeight: '700', color: '#2A1F0A' },
  quiet: { fontSize: 12, color: '#8878A8', lineHeight: 18 },
  kindChip: {
    flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  kindChipOn: { backgroundColor: 'rgba(232,200,138,0.16)', borderColor: 'rgba(232,200,138,0.45)' },
  kindChipText: { fontSize: 12, fontWeight: '700', color: '#8878A8' },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.12)', padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: '#E8C88A' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#F5D5E0', alignSelf: 'flex-start' },
  signOut: { alignItems: 'center', paddingVertical: 26 },
  signOutText: { fontSize: 12, color: '#8878A8', textDecorationLine: 'underline' },
});
