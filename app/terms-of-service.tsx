import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import GradientScreen from '../components/GradientScreen';
import { F } from '../components/rd';
import { PageTitle } from '../components/rd/kit';

const LAST_UPDATED = 'December 2026';

interface SectionProps { title: string; children: string }
function Section({ title, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionBody}>{children}</Text>
    </View>
  );
}

export default function TermsOfServiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <GradientScreen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <MaterialIcons name="chevron-left" size={22} color={theme.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>About</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <PageTitle title="Terms of Service" sub="The agreement between you and Grimoire." />
        <Text style={styles.updated}>Last updated: {LAST_UPDATED}</Text>
        <Text style={styles.intro}>
          By creating an account or using Grimoire you agree to these terms. Please read them; they are short and written to be understood.
        </Text>

        <Section title="What Grimoire Is">
          {`Grimoire is a personal practice companion for tracking rituals, intentions, journaling, and related spiritual practice. It is a tool for reflection and organisation. It does not provide medical, legal, financial, or psychological advice, and nothing in the app is a promise of any real-world outcome.`}
        </Section>

        <Section title="Your Account">
          {`You create an account with an email address and password so your practice can be restored if you lose or change your device. You are responsible for keeping your password private and for everything that happens under your account. You must be at least 17 to use Grimoire.`}
        </Section>

        <Section title="Your Content">
          {`Everything you record in Grimoire (rituals, journal entries, intentions, manifestations) is yours. We claim no ownership of it. We store it only to provide the service to you, as described in the Privacy Policy.`}
        </Section>

        <Section title="Acceptable Use">
          {`Do not use Grimoire to break the law, to harm others, or to attempt to access accounts or data that are not yours. We may suspend accounts that abuse the service.`}
        </Section>

        <Section title="Payments">
          {`If you purchase a paid plan, prices and terms are shown at checkout before you pay. Unless stated otherwise at purchase, subscriptions renew until cancelled and can be cancelled any time, taking effect at the end of the paid period.`}
        </Section>

        <Section title="Service Changes">
          {`We work to keep Grimoire available and improving, but the service is provided "as is", and features may change. We will not remove your stored practice data without notice.`}
        </Section>

        <Section title="Liability">
          {`To the fullest extent permitted by law, Grimoire and its creators are not liable for indirect or consequential damages arising from use of the app. Our total liability is limited to the amount you paid for the service in the past 12 months.`}
        </Section>

        <Section title="Ending the Agreement">
          {`You can stop using Grimoire at any time and delete your data from Profile. We may end or suspend access for breach of these terms.`}
        </Section>

        <Section title="Changes to These Terms">
          {`If we change these terms we will update the date at the top of this page. Continued use after changes means you accept the updated terms.`}
        </Section>

        <Section title="Contact">
          {`Questions about these terms: hello@grimoire.app`}
        </Section>

        <View style={styles.footer}>
          <Text style={styles.footerGlyph}>☽</Text>
          <Text style={styles.footerText}>Your practice. Your data. Your space.</Text>
        </View>
      </ScrollView>
    </GradientScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  headerBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 12, letterSpacing: 2.2, color: '#A898BE', textTransform: 'uppercase' as const },
  updated: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted, marginTop: 20, marginBottom: 12 },
  intro: { fontFamily: F.sans, fontSize: 14, lineHeight: 22, color: theme.textSecondary, marginBottom: 20 },
  section: { marginBottom: 22 },
  sectionTitle: { fontFamily: F.displaySemi, fontSize: 19, color: theme.textPrimary, marginBottom: 8 },
  sectionBody: { fontFamily: F.sans, fontSize: 14, lineHeight: 22, color: theme.textSecondary },
  footer: { alignItems: 'center', marginTop: 16 },
  footerGlyph: { fontSize: 22, color: theme.textMuted, marginBottom: 6 },
  footerText: { fontFamily: F.displayItalic, fontSize: 14, color: theme.textMuted },
});
