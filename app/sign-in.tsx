import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, Platform, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { F, Moon } from '../components/rd';
import { supabase, supabaseReady } from '../services/supabaseClient';
import { pullPracticeData } from '../services/practiceSync';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSubmit = EMAIL_RE.test(email.trim()) && password.length > 0 && !busy;

  const handleSignIn = async () => {
    if (!EMAIL_RE.test(email.trim())) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (!supabaseReady) { setError('Connection is not configured.'); return; }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) {
        setError(err.message === 'Invalid login credentials' ? 'Email or password is incorrect.' : err.message);
        setBusy(false);
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // Hydrate this device from the account, then land on the dashboard.
      // practiceSync's auth listener also pulls and reloads when the signed-in
      // user changes; doing it here as well keeps the path deterministic.
      try { await pullPracticeData(); } catch {}
      if (Platform.OS === 'web' && typeof location !== 'undefined') {
        location.href = '/';
      } else {
        router.replace('/(tabs)');
      }
    } catch (e: any) {
      setError(e?.message || 'Network error. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(155,109,181,0.22)', 'rgba(100,60,160,0.1)', 'transparent']}
        locations={[0, 0.5, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', inset: 0 }} pointerEvents="none"
      />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.topRow}>
            <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
              <MaterialIcons name="chevron-left" size={20} color={theme.textMuted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Moon size={110} hero phaseIndex={4} style={{ marginBottom: 18 }} />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.sub}>Sign in to open your grimoire on this device.</Text>

            <View style={{ width: '100%', gap: 12, marginTop: 8 }}>
              <View>
                <Text style={styles.label}>EMAIL</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={t => { setEmail(t); setEmailError(null); setError(null); }}
                  onBlur={() => { if (email.trim() && !EMAIL_RE.test(email.trim())) setEmailError('Enter a valid email address.'); }}
                  placeholder="you@example.com"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
                {emailError ? <Text style={styles.fieldError}>{emailError}</Text> : null}
              </View>
              <View>
                <Text style={styles.label}>PASSWORD</Text>
                <View style={styles.pwRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, borderWidth: 0, backgroundColor: 'transparent' }]}
                    value={password}
                    onChangeText={t => { setPassword(t); setError(null); }}
                    placeholder="Your password"
                    placeholderTextColor={theme.textMuted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    returnKeyType="done"
                    onSubmitEditing={handleSignIn}
                  />
                  <Pressable onPress={() => setShowPassword(s => !s)} hitSlop={10} style={{ paddingHorizontal: 12 }}>
                    <MaterialIcons name={showPassword ? 'visibility-off' : 'visibility'} size={20} color={theme.textMuted} />
                  </Pressable>
                </View>
              </View>
              {error ? <Text style={styles.fieldError}>{error}</Text> : null}
            </View>

            <Pressable style={[styles.btn, !canSubmit && { opacity: 0.45 }]} onPress={handleSignIn} disabled={!canSubmit}>
              <LinearGradient colors={['#D9C2E8', '#D9C2E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                <Text style={styles.btnText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={() => router.push('/forgot-password' as any)} hitSlop={10} style={{ marginTop: 16 }}>
              <Text style={styles.link}>Forgot your password?</Text>
            </Pressable>
            <Pressable onPress={() => router.replace('/onboarding' as any)} hitSlop={10} style={{ marginTop: 10 }}>
              <Text style={styles.link}>New here? Begin your practice</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  wrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 48 },
  title: { fontFamily: F.display, fontSize: 30, color: theme.textPrimary, marginBottom: 8, textAlign: 'center' },
  sub: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, textAlign: 'center', marginBottom: 18 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', marginBottom: 6 },
  input: {
    width: '100%', borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)',
    fontFamily: F.display, fontSize: 17, color: '#F7EEF9', padding: 14,
  },
  pwRow: {
    width: '100%', flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)',
  },
  fieldError: { fontFamily: F.sans, fontSize: 12, color: theme.error, marginTop: 6 },
  btn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginTop: 22 },
  btnGrad: { paddingVertical: 16, alignItems: 'center' },
  btnText: { fontFamily: F.sansSemi, fontSize: 16, color: '#2A1540' },
  link: { fontFamily: F.sans, fontSize: 14, color: theme.textMuted, textDecorationLine: 'underline' },
});
