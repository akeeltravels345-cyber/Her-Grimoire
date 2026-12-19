import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import { F, Moon } from '../components/rd';
import { supabase } from '../services/supabaseClient';

/**
 * Landing page for Supabase recovery links. The client is configured with
 * detectSessionInUrl: false, so the tokens arrive in the URL hash and are
 * exchanged for a session here before the new password is set.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const [ready, setReady] = useState<'checking' | 'ok' | 'invalid'>('checking');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'web' && typeof location !== 'undefined' && location.hash.includes('access_token')) {
          const params = new URLSearchParams(location.hash.slice(1));
          const access_token = params.get('access_token') || '';
          const refresh_token = params.get('refresh_token') || '';
          if (access_token && refresh_token) {
            const { error: err } = await supabase.auth.setSession({ access_token, refresh_token });
            if (!err) {
              history.replaceState(null, '', location.pathname); // drop tokens from the URL
              setReady('ok');
              return;
            }
          }
        }
        // Already signed in (e.g. native, or session restored) also counts.
        const { data } = await supabase.auth.getSession();
        setReady(data.session ? 'ok' : 'invalid');
      } catch {
        setReady('invalid');
      }
    })();
  }, []);

  const handleSave = async () => {
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) { setError(err.message); setBusy(false); return; }
      setDone(true);
    } catch (e: any) {
      setError(e?.message || 'Network error. Try again.');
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
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <Moon size={96} hero phaseIndex={2} style={{ marginBottom: 18 }} />
          <Text style={styles.title}>Choose a new password</Text>

          {ready === 'checking' ? (
            <Text style={styles.sub}>Checking your reset link…</Text>
          ) : ready === 'invalid' ? (
            <>
              <Text style={styles.sub}>This reset link is invalid or has expired. Request a new one and open it on this device.</Text>
              <Pressable onPress={() => router.replace('/forgot-password' as any)} hitSlop={10} style={{ marginTop: 16 }}>
                <Text style={styles.link}>Request a new link</Text>
              </Pressable>
            </>
          ) : done ? (
            <>
              <Text style={styles.sub}>Your password is updated. You are signed in on this device.</Text>
              <Pressable style={styles.btn} onPress={() => {
                if (Platform.OS === 'web' && typeof location !== 'undefined') location.href = '/';
                else router.replace('/(tabs)' as any);
              }}>
                <LinearGradient colors={['#D9C2E8', '#D9C2E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                  <Text style={styles.btnText}>Open my grimoire</Text>
                </LinearGradient>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.sub}>Enter a new password for your account.</Text>
              <View style={{ width: '100%', marginTop: 8 }}>
                <Text style={styles.label}>NEW PASSWORD</Text>
                <View style={styles.pwRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, borderWidth: 0, backgroundColor: 'transparent' }]}
                    value={password}
                    onChangeText={t => { setPassword(t); setError(null); }}
                    placeholder="At least 8 characters"
                    placeholderTextColor={theme.textMuted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    returnKeyType="done"
                    onSubmitEditing={handleSave}
                  />
                  <Pressable onPress={() => setShowPassword(s => !s)} hitSlop={10} style={{ paddingHorizontal: 12 }}>
                    <MaterialIcons name={showPassword ? 'visibility-off' : 'visibility'} size={20} color={theme.textMuted} />
                  </Pressable>
                </View>
                {error ? <Text style={styles.fieldError}>{error}</Text> : null}
              </View>
              <Pressable style={[styles.btn, (busy || password.length < 8) && { opacity: 0.45 }]} onPress={handleSave} disabled={busy || password.length < 8}>
                <LinearGradient colors={['#D9C2E8', '#D9C2E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                  <Text style={styles.btnText}>{busy ? 'Saving…' : 'Save new password'}</Text>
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
  wrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 48 },
  title: { fontFamily: F.display, fontSize: 28, color: theme.textPrimary, marginBottom: 8, textAlign: 'center' },
  sub: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, textAlign: 'center', marginBottom: 14, lineHeight: 21 },
  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', marginBottom: 6 },
  input: { fontFamily: F.display, fontSize: 17, color: '#F7EEF9', padding: 14 },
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
