import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import { F, Moon } from '../components/rd';
import { supabase, supabaseReady } from '../services/supabaseClient';
import { REAL_APP_URL } from '../constants/featureFlags';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSend = async () => {
    if (!EMAIL_RE.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if (!supabaseReady) { setError('Connection is not configured.'); return; }
    setBusy(true);
    setError(null);
    try {
      const redirectTo = Platform.OS === 'web' && typeof location !== 'undefined'
        ? `${location.origin}/reset-password`
        : `${REAL_APP_URL}/reset-password`; // the phone app has no web address of its own
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (err) { setError(err.message); setBusy(false); return; }
      setSent(true);
    } catch (e: any) {
      setError(e?.message || 'Network error. Check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(155,109,181,0.22)', 'rgba(100,60,160,0.1)', 'transparent']}
        locations={[0, 0.5, 1]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', inset: 0 }} pointerEvents="none"
      />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <MaterialIcons name="chevron-left" size={20} color={theme.textMuted} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <Moon size={96} hero phaseIndex={6} style={{ marginBottom: 18 }} />
          <Text style={styles.title}>Reset your password</Text>
          {sent ? (
            <>
              <Text style={styles.sub}>
                If an account exists for {email.trim()}, a reset link is on its way. Open the email on this device and follow the link to choose a new password.
              </Text>
              <Pressable onPress={() => router.replace('/sign-in' as any)} hitSlop={10} style={{ marginTop: 18 }}>
                <Text style={styles.link}>Back to sign in</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.sub}>Enter the email on your account and we will send a reset link.</Text>
              <View style={{ width: '100%', marginTop: 8 }}>
                <Text style={styles.label}>EMAIL</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={t => { setEmail(t); setError(null); }}
                  placeholder="you@example.com"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleSend}
                />
                {error ? <Text style={styles.fieldError}>{error}</Text> : null}
              </View>
              <Pressable style={[styles.btn, (busy || !email.trim()) && { opacity: 0.45 }]} onPress={handleSend} disabled={busy || !email.trim()}>
                <LinearGradient colors={['#D9C2E8', '#D9C2E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                  <Text style={styles.btnText}>{busy ? 'Sending…' : 'Send reset link'}</Text>
                </LinearGradient>
              </Pressable>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  wrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 48 },
  title: { fontFamily: F.display, fontSize: 28, color: theme.textPrimary, marginBottom: 8, textAlign: 'center' },
  sub: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, textAlign: 'center', marginBottom: 14, lineHeight: 21 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', marginBottom: 6 },
  input: {
    width: '100%', borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)',
    fontFamily: F.display, fontSize: 17, color: '#F7EEF9', padding: 14,
  },
  fieldError: { fontFamily: F.sans, fontSize: 12, color: theme.error, marginTop: 6 },
  btn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginTop: 22 },
  btnGrad: { paddingVertical: 16, alignItems: 'center' },
  btnText: { fontFamily: F.sansSemi, fontSize: 16, color: '#2A1540' },
  link: { fontFamily: F.sans, fontSize: 14, color: theme.textMuted, textDecorationLine: 'underline' },
});
