import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, Platform, KeyboardAvoidingView, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import GradientScreen from '../components/GradientScreen';
import { F } from '../components/rd';
import { supabase, supabaseReady } from '../services/supabaseClient';

type TicketType = 'support' | 'feature';

interface Ticket {
  id: string;
  type: TicketType;
  subject: string;
  body: string;
  status: 'open' | 'answered' | 'closed';
  admin_reply: string | null;
  created_at: string;
}

const STATUS_LABEL: Record<Ticket['status'], string> = {
  open: 'Open',
  answered: 'Answered',
  closed: 'Closed',
};
const STATUS_COLOR: Record<Ticket['status'], string> = {
  open: '#C9A84C',
  answered: '#7ED4A8',
  closed: '#9F90B8',
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [type, setType] = useState<TicketType>('support');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentFlash, setSentFlash] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    if (!supabaseReady) { setLoading(false); return; }
    try {
      const { data, error: err } = await supabase
        .from('support_tickets')
        .select('id, type, subject, body, status, admin_reply, created_at')
        .order('created_at', { ascending: false })
        .limit(50);
      if (!err && data) setTickets(data as Ticket[]);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { loadTickets(); }, [loadTickets]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadTickets();
    setRefreshing(false);
  }, [loadTickets]);

  const handleSubmit = async () => {
    if (!subject.trim()) { setError('Add a short subject.'); return; }
    if (!body.trim()) { setError(type === 'feature' ? 'Describe the feature you would like.' : 'Describe what happened.'); return; }
    if (!supabaseReady) { setError('Connection is not configured.'); return; }
    setSending(true);
    setError(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user?.id;
      if (!uid) {
        setError('No connection to the grimoire service. Check your internet and try again.');
        setSending(false);
        return;
      }
      const { error: err } = await supabase.from('support_tickets').insert({
        user_id: uid,
        type,
        subject: subject.trim().slice(0, 200),
        body: body.trim().slice(0, 5000),
        email: sess.session?.user?.email || null,
      });
      if (err) { setError(err.message); setSending(false); return; }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSubject('');
      setBody('');
      setSentFlash(true);
      setTimeout(() => setSentFlash(false), 3500);
      await loadTickets();
    } catch (e: any) {
      setError(e?.message || 'Network error. Try again.');
    }
    setSending(false);
  };

  return (
    <GradientScreen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <MaterialIcons name="chevron-left" size={22} color={theme.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Support & Feedback</Text>
        <View style={{ width: 44 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.textMuted} />}
        >
          <Text style={styles.title}>How can we help?</Text>
          <Text style={styles.sub}>Report a problem or tell us what Grimoire should do next. We read everything.</Text>

          {/* Type selector */}
          <View style={styles.typeRow}>
            <Pressable
              style={[styles.typeChip, type === 'support' && styles.typeChipActive]}
              onPress={() => { Haptics.selectionAsync(); setType('support'); }}
            >
              <MaterialIcons name="help-outline" size={16} color={type === 'support' ? '#2A1540' : theme.textSecondary} />
              <Text style={[styles.typeChipText, type === 'support' && styles.typeChipTextActive]}>Support issue</Text>
            </Pressable>
            <Pressable
              style={[styles.typeChip, type === 'feature' && styles.typeChipActive]}
              onPress={() => { Haptics.selectionAsync(); setType('feature'); }}
            >
              <MaterialIcons name="auto-awesome" size={16} color={type === 'feature' ? '#2A1540' : theme.textSecondary} />
              <Text style={[styles.typeChipText, type === 'feature' && styles.typeChipTextActive]}>Feature request</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>SUBJECT</Text>
          <TextInput
            style={styles.input}
            value={subject}
            onChangeText={t => { setSubject(t); setError(null); }}
            placeholder={type === 'feature' ? 'e.g. Tarot spread tracking' : 'e.g. Ritual reminder did not arrive'}
            placeholderTextColor={theme.textMuted}
            maxLength={200}
            returnKeyType="next"
          />

          <Text style={[styles.label, { marginTop: 14 }]}>{type === 'feature' ? 'WHAT WOULD YOU LIKE?' : 'WHAT HAPPENED?'}</Text>
          <TextInput
            style={[styles.input, styles.bodyInput]}
            value={body}
            onChangeText={t => { setBody(t); setError(null); }}
            placeholder={type === 'feature'
              ? 'Describe the feature and how you would use it in your practice...'
              : 'What did you expect, and what happened instead?'}
            placeholderTextColor={theme.textMuted}
            multiline
            maxLength={5000}
            textAlignVertical="top"
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable style={[styles.btn, sending && { opacity: 0.45 }]} onPress={handleSubmit} disabled={sending}>
            <LinearGradient colors={['#D9C2E8', '#D9C2E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
              <Text style={styles.btnText}>
                {sending ? 'Sending…' : sentFlash ? 'Sent. Thank you!' : type === 'feature' ? 'Send feature request' : 'Send support request'}
              </Text>
            </LinearGradient>
          </Pressable>

          {/* My tickets */}
          <Text style={styles.sectionTitle}>YOUR TICKETS</Text>
          {loading ? (
            <Text style={styles.emptyText}>Loading…</Text>
          ) : tickets.length === 0 ? (
            <Text style={styles.emptyText}>Nothing yet. Anything you send appears here, with our reply.</Text>
          ) : (
            tickets.map(t => {
              const open = expanded === t.id;
              return (
                <Pressable key={t.id} style={styles.ticketCard} onPress={() => setExpanded(open ? null : t.id)}>
                  <View style={styles.ticketTop}>
                    <MaterialIcons
                      name={t.type === 'feature' ? 'auto-awesome' : 'help-outline'}
                      size={16}
                      color={theme.textMuted}
                    />
                    <Text style={styles.ticketSubject} numberOfLines={open ? undefined : 1}>{t.subject}</Text>
                    <View style={[styles.statusChip, { borderColor: STATUS_COLOR[t.status] + '66', backgroundColor: STATUS_COLOR[t.status] + '1A' }]}>
                      <Text style={[styles.statusChipText, { color: STATUS_COLOR[t.status] }]}>{STATUS_LABEL[t.status]}</Text>
                    </View>
                  </View>
                  <Text style={styles.ticketDate}>{fmtDate(t.created_at)}</Text>
                  {open ? (
                    <>
                      <Text style={styles.ticketBody}>{t.body}</Text>
                      {t.admin_reply ? (
                        <View style={styles.replyBox}>
                          <Text style={styles.replyLabel}>REPLY FROM GRIMOIRE</Text>
                          <Text style={styles.replyText}>{t.admin_reply}</Text>
                        </View>
                      ) : t.status === 'open' ? (
                        <Text style={styles.ticketPending}>We'll reply here.</Text>
                      ) : null}
                    </>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </GradientScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  headerBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 12, letterSpacing: 2.2, color: '#A898BE', textTransform: 'uppercase' as const },

  title: { fontFamily: F.display, fontSize: 28, color: theme.textPrimary, marginTop: 20, marginBottom: 6 },
  sub: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, lineHeight: 21, marginBottom: 18 },

  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  typeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)', backgroundColor: 'rgba(255,255,255,0.04)',
  },
  typeChipActive: { backgroundColor: '#D9C2E8', borderColor: '#D9C2E8' },
  typeChipText: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textSecondary },
  typeChipTextActive: { color: '#2A1540' },

  label: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', marginBottom: 6 },
  input: {
    width: '100%', borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)',
    fontFamily: F.sans, fontSize: 15, color: '#F7EEF9', padding: 14,
  },
  bodyInput: { minHeight: 120, lineHeight: 21 },
  errorText: { fontFamily: F.sans, fontSize: 12, color: theme.error, marginTop: 8 },

  btn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginTop: 18 },
  btnGrad: { paddingVertical: 15, alignItems: 'center' },
  btnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#2A1540' },

  sectionTitle: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', marginTop: 30, marginBottom: 10 },
  emptyText: { fontFamily: F.sans, fontSize: 13, color: theme.textMuted, lineHeight: 20 },

  ticketCard: {
    borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.05)',
    borderRadius: 14, padding: 14, marginBottom: 10,
  },
  ticketTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ticketSubject: { flex: 1, fontFamily: F.sansMedium, fontSize: 14, color: theme.textPrimary },
  statusChip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  statusChipText: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 0.6 },
  ticketDate: { fontFamily: F.sans, fontSize: 11, color: theme.textMuted, marginTop: 4, marginLeft: 24 },
  ticketBody: { fontFamily: F.sans, fontSize: 13, color: theme.textSecondary, lineHeight: 20, marginTop: 10 },
  ticketPending: { fontFamily: F.displayItalic, fontSize: 13, color: theme.textMuted, marginTop: 10 },
  replyBox: {
    marginTop: 12, borderLeftWidth: 2, borderLeftColor: '#7ED4A8',
    backgroundColor: 'rgba(126,212,168,0.07)', borderRadius: 8, padding: 12,
  },
  replyLabel: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.6, color: '#7ED4A8', marginBottom: 6 },
  replyText: { fontFamily: F.sans, fontSize: 13, color: theme.textSecondary, lineHeight: 20 },
});
