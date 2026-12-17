import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { useCircle } from '../services/communityStore';

type Mode = 'welcome' | 'signIn' | 'signUp';

const PRACTICES = [
  'Hoodoo / Rootwork', 'Voodoo / Vodou', 'Wicca', 'Pagan',
  'Ceremonial magic', 'Traditional witchcraft', 'Green witchcraft',
  'Kitchen witchcraft', 'Chaos magic', 'Norse / Heathen',
  'Santería / Lucumí', 'Brujería', 'Eclectic', 'Just curious',
];

const EXPERIENCE_LEVELS = [
  { id: 'beginning', label: 'Just beginning' },
  { id: 'exploring', label: 'Still exploring' },
  { id: 'established', label: 'Established practice' },
  { id: 'seasoned', label: 'Seasoned, I guide others' },
];

/**
 * Wraps the Circle: shows the welcome ritual until the member is signed in
 * with a profile, then renders the community. (COMMUNITY-spec.md §1 Profiles)
 */
export default function CircleAuthGate({ children }: { children: React.ReactNode }) {
  const { authPhase, initAuth, signIn, signUp, createProfile } = useCircle();

  const [mode, setMode] = useState<Mode>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [nickname, setNickname] = useState('');
  const [practices, setPractices] = useState<string[]>([]);
  const [dob, setDob] = useState('');
  const [country, setCountry] = useState('');
  const [gender, setGender] = useState('');
  const [experience, setExperience] = useState('');
  const [bio, setBio] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showCustomPractice, setShowCustomPractice] = useState(false);
  const [customPractice, setCustomPractice] = useState('');

  const togglePractice = (p: string) => {
    Haptics.selectionAsync();
    setPractices(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  };

  const addCustomPractice = () => {
    const t = customPractice.trim();
    if (!t) return;
    Haptics.selectionAsync();
    setPractices(prev => prev.some(x => x.toLowerCase() === t.toLowerCase()) ? prev : [...prev, t]);
    setCustomPractice('');
    setShowCustomPractice(false);
  };

  useEffect(() => { initAuth(); }, []);

  if (authPhase === 'ready') return <>{children}</>;

  if (authPhase === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  if (authPhase === 'confirmEmail') {
    return (
      <View style={styles.center}>
        <Text style={styles.glyph}>✉️</Text>
        <Text style={styles.title}>One more step</Text>
        <Text style={styles.sub}>
          We sent a confirmation link to your email. Open it, then come back here and sign in.
        </Text>
        <Pressable style={styles.linkBtn} onPress={() => { useCircle.setState({ authPhase: 'signedOut' }); setMode('signIn'); }}>
          <Text style={styles.linkText}>I've confirmed it, sign me in</Text>
        </Pressable>
      </View>
    );
  }

  if (authPhase === 'needsProfile') {
    const canCreate = firstName.trim().length > 0 && experience !== '' && agreed && !busy;
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.wrap, { justifyContent: 'flex-start', paddingTop: 28 }]} keyboardShouldPersistTaps="handled">
          <Text style={styles.glyph}>✦</Text>
          <Text style={styles.title}>Welcome, sister</Text>
          <Text style={styles.sub}>A moment to know you, then the circle is yours.</Text>

          <Text style={styles.label}>YOUR FIRST NAME</Text>
          <TextInput
            style={styles.input}
            value={firstName}
            onChangeText={setFirstName}
            placeholder="Just for us, never shown publicly"
            placeholderTextColor="#8878A8"
          />

          <Text style={styles.label}>COMMUNITY NICKNAME</Text>
          <TextInput
            style={styles.input}
            value={nickname}
            onChangeText={setNickname}
            placeholder={firstName.trim() ? `Leave empty to go by ${firstName.trim()}` : 'Luna, Maeve, Sage & Salt...'}
            placeholderTextColor="#8878A8"
          />
          <Text style={styles.fieldHint}>This is the name the circle sees. It can simply be your first name.</Text>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>DATE OF BIRTH</Text>
              <TextInput
                style={styles.input}
                value={dob}
                onChangeText={setDob}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8878A8"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>COUNTRY</Text>
              <TextInput
                style={styles.input}
                value={country}
                onChangeText={setCountry}
                placeholder="United Kingdom"
                placeholderTextColor="#8878A8"
              />
            </View>
          </View>

          <Text style={styles.label}>GENDER (OPTIONAL)</Text>
          <View style={styles.chipWrap}>
            {['Woman', 'Non-binary', 'Trans woman', 'Prefer not to say'].map(g => {
              const on = gender === g;
              return (
                <Pressable key={g} style={[styles.chip, on && styles.genderChipOn]} onPress={() => { Haptics.selectionAsync(); setGender(on ? '' : g); }}>
                  <Text style={[styles.chipText, on && { color: '#DFC4EB' }]}>{g}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>WHAT DO YOU PRACTICE?</Text>
          <View style={styles.chipWrap}>
            {PRACTICES.map(p => {
              const on = practices.includes(p);
              return (
                <Pressable key={p} style={[styles.chip, on && styles.chipOn]} onPress={() => togglePractice(p)}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{p}</Text>
                </Pressable>
              );
            })}
            {practices.filter(p => !PRACTICES.includes(p)).map(p => (
              <Pressable key={p} style={[styles.chip, styles.chipOn]} onPress={() => togglePractice(p)}>
                <Text style={[styles.chipText, styles.chipTextOn]}>{p} ×</Text>
              </Pressable>
            ))}
            <Pressable
              style={[styles.chip, styles.chipAdd]}
              onPress={() => { Haptics.selectionAsync(); setShowCustomPractice(s => !s); }}
            >
              <Text style={[styles.chipText, { color: '#E8C88A' }]}>+ Something else</Text>
            </Pressable>
          </View>
          {showCustomPractice ? (
            <View style={styles.customRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={customPractice}
                onChangeText={setCustomPractice}
                placeholder="Name your path..."
                placeholderTextColor="#8878A8"
                autoFocus
                returnKeyType="done"
                onSubmitEditing={addCustomPractice}
              />
              <Pressable
                style={[styles.customAddBtn, !customPractice.trim() && { opacity: 0.4 }]}
                disabled={!customPractice.trim()}
                onPress={addCustomPractice}
              >
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#2A1F0A' }}>Add</Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={styles.label}>WHERE ARE YOU ON YOUR PATH?</Text>
          <View style={styles.chipWrap}>
            {EXPERIENCE_LEVELS.map(lv => {
              const on = experience === lv.id;
              return (
                <Pressable
                  key={lv.id}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => { Haptics.selectionAsync(); setExperience(lv.id); }}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{lv.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>A LINE ABOUT YOU (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
            value={bio}
            onChangeText={setBio}
            placeholder="Green witch, tea hoarder, moon watcher..."
            placeholderTextColor="#8878A8"
            multiline
          />

          <Pressable style={styles.agreeRow} onPress={() => { Haptics.selectionAsync(); setAgreed(a => !a); }}>
            <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
              {agreed ? <Text style={{ color: '#2A1F0A', fontSize: 14, fontWeight: '700' }}>✓</Text> : null}
            </View>
            <Text style={styles.agreeText}>
              I agree to hold this space kindly: no judgment of paths, what's shared here stays here, no selling.
            </Text>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.goldBtn, !canCreate && { opacity: 0.4 }]}
            disabled={!canCreate}
            onPress={async () => {
              setBusy(true); setError(null);
              const dobOk = /^\d{4}-\d{2}-\d{2}$/.test(dob.trim());
              const err = await createProfile({
                firstName,
                nickname: nickname.trim() || firstName,
                bio,
                practices,
                experience,
                dob: dobOk ? dob.trim() : undefined,
                country,
                gender,
              });
              if (err) setError(err);
              setBusy(false);
            }}
          >
            <Text style={styles.goldBtnText}>{busy ? 'Entering...' : 'Enter the circle'}</Text>
          </Pressable>
          <View style={{ height: 30 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // signedOut
  const submit = async () => {
    setBusy(true); setError(null);
    Haptics.selectionAsync();
    const err = mode === 'signUp' ? await signUp(email, password) : await signIn(email, password);
    if (err) setError(err);
    setBusy(false);
  };
  const canSubmit = email.trim().includes('@') && password.length >= 6 && !busy;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Text style={styles.glyph}>🕯</Text>
        <Text style={styles.title}>The Circle</Text>
        <Text style={styles.sub}>
          A free space for women to share, ask, and chill together. Kind eyes only.
        </Text>

        {mode === 'welcome' ? (
          <>
            <Pressable style={styles.goldBtn} onPress={() => setMode('signUp')}>
              <Text style={styles.goldBtnText}>Join the circle</Text>
            </Pressable>
            <Pressable style={styles.linkBtn} onPress={() => setMode('signIn')}>
              <Text style={styles.linkText}>I already have a place here</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor="#8878A8"
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <Text style={styles.label}>PASSWORD</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={mode === 'signUp' ? 'At least 6 characters' : 'Your password'}
              placeholderTextColor="#8878A8"
              secureTextEntry
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable style={[styles.goldBtn, !canSubmit && { opacity: 0.4 }]} disabled={!canSubmit} onPress={submit}>
              <Text style={styles.goldBtnText}>
                {busy ? 'One moment...' : mode === 'signUp' ? 'Create my place' : 'Sign in'}
              </Text>
            </Pressable>
            <Pressable style={styles.linkBtn} onPress={() => { setError(null); setMode(mode === 'signUp' ? 'signIn' : 'signUp'); }}>
              <Text style={styles.linkText}>
                {mode === 'signUp' ? 'I already have a place here' : 'I need to join first'}
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  wrap: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 40 },
  glyph: { fontSize: 44, textAlign: 'center', marginBottom: 12 },
  title: {
    fontSize: 30, color: '#F5D5E0', fontFamily: theme.fonts.serif,
    textAlign: 'center', marginBottom: 8,
  },
  sub: {
    fontSize: 15, color: '#C4B0D8', textAlign: 'center', lineHeight: 22, marginBottom: 26,
  },
  label: {
    fontSize: 12, fontWeight: '600', color: '#8878A8', letterSpacing: 1.4, marginBottom: 8, marginTop: 6,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14,
    fontSize: 16, color: '#F5D5E0',
  },
  fieldHint: { fontSize: 13, color: '#8878A8', marginTop: -8, marginBottom: 10, lineHeight: 18 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  chipOn: { backgroundColor: 'rgba(201,160,220,0.18)', borderColor: 'rgba(201,160,220,0.55)' },
  genderChipOn: { backgroundColor: 'rgba(201,160,220,0.18)', borderColor: 'rgba(201,160,220,0.55)' },
  chipAdd: { borderColor: 'rgba(232,200,138,0.45)', backgroundColor: 'rgba(232,200,138,0.08)' },
  customRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: -4, marginBottom: 14 },
  customAddBtn: {
    backgroundColor: '#E8C88A', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 12,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: '#8878A8' },
  chipTextOn: { color: '#DFC4EB' },
  agreeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginVertical: 10 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, marginTop: 1,
    borderWidth: 1.5, borderColor: 'rgba(232,200,138,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: '#E8C88A', borderColor: '#E8C88A' },
  agreeText: { flex: 1, fontSize: 14, color: '#C4B0D8', lineHeight: 20 },
  error: { fontSize: 14, color: '#F09595', textAlign: 'center', marginVertical: 8 },
  goldBtn: {
    backgroundColor: '#E8C88A', borderRadius: 14, paddingVertical: 15,
    alignItems: 'center', marginTop: 12,
  },
  goldBtnText: { fontSize: 16, fontWeight: '700', color: '#2A1F0A', fontFamily: theme.fonts.serif },
  linkBtn: { paddingVertical: 14, alignItems: 'center' },
  linkText: { fontSize: 15, color: '#8878A8', textDecorationLine: 'underline' },
});
