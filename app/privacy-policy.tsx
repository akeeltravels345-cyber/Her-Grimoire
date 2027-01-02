import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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

export default function PrivacyPolicyScreen() {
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
          <PageTitle title="Privacy Policy" sub="Your practice. Your data. Your space." />
        <Text style={styles.updated}>Last updated: {LAST_UPDATED}</Text>
        <Text style={styles.intro}>
          Grimoire is a personal witchcraft practice companion. Your privacy matters deeply to us. This policy explains what we collect, why, and how we keep it safe.
        </Text>

        <Section title="What We Collect">
          {`Grimoire keeps your practice data (rituals, journal entries, intentions, and manifestations) on your device, and also saves a private copy to your account so it is safe if you lose your device and follows you when you sign in elsewhere. That copy is stored with Supabase (a cloud database service) and can only be read by your own account.

If you add an email and password to secure your grimoire, we store that email address so you can sign in and reset your password.

When you set up your profile, we ask for your name, spiritual tradition, and experience level. This is saved the same way as the rest of your practice.

We do not sell your data, show ads, or track you across other apps or websites.

How you found us: when you arrive from our website, a post or an invite link, we note which one it was and count one anonymous "joined" event when you finish setting up. That count carries a random code, never your name, email or anything from your practice. We use it only to learn which of our own pages and posts bring people to Grimoire.

Moon notes: if you leave your email on our website for moon notes, we store that address to send them and nothing else. Every note has an unsubscribe link.`}
        </Section>

        <Section title="The Circle (Community)">
          {`Grimoire includes an optional community space called The Circle, hosted on Supabase (a cloud database service). If you take part in The Circle, the following is stored on those servers: a community identity created for you, your chosen display name (taken from the first name on your Grimoire profile unless you change it), and anything you choose to post, comment, or share there, along with any community profile details you add.

Posts and comments in The Circle are visible to other members. Your private practice data (rituals, journals, intentions, manifestations) is never shown in The Circle or shared with other members.

The Circle is not open in this version of Grimoire, so no community notifications are sent. If it opens later, a control for them will be added to Profile, under Notifications, and this policy will be updated.`}
        </Section>

        <Section title="Notifications">
          {`Notifications are off until you switch them on. All controls are in Profile, under Notifications, and nowhere else:

Ritual reminders: 3 days before, the day before, the morning of a ritual, and one last reminder that evening if the ritual is still not marked completed. Each can be switched on or off, and you choose the morning and evening times.
Moon phase alerts: on the day of each full and new moon.
Journal prompts: Tonight's Whisper, each evening at the time you choose.

Your browser or phone asks for permission only when you switch one of these on. Reminders are worked out on your device from your own practice data; no outside service receives that data in order to send them. On the web, alerts arrive while Grimoire is open in a browser tab or installed app. Every reminder is also kept in the in-app inbox (the bell on Home) on your device. You can switch any of them off at any time, or block notifications for Grimoire in your browser or phone settings.`}
        </Section>

        <Section title="Analytics & Tracking">
          {`Grimoire does not use any analytics SDKs, ad networks, or third-party tracking tools. We do not track your behaviour, sessions, or usage patterns.`}
        </Section>

        <Section title="Data Sharing">
          {`We do not sell, rent, or share your personal data with any third parties. Your rituals, intentions, journal entries, and profile information stay on your device. What you post in The Circle is shared with the community by your own choice.`}
        </Section>

        <Section title="Children's Privacy">
          {`Grimoire is not directed at children under 17. We do not knowingly collect personal information from children.`}
        </Section>

        <Section title="Data Deletion">
          {`You can delete everything at any time from inside the app.

Profile, then Clear All Practice Data: removes your rituals, manifestations and journal entries from your device and from your account, and keeps the account itself.

Profile, then Delete Account: permanently deletes your account, your sign-in, and all data tied to it, on your device and on our servers. This cannot be undone.`}
        </Section>

        <Section title="Changes to This Policy">
          {`We may update this policy as the app evolves. When we do, we'll update the "Last updated" date at the top of this page. Continued use of the app after changes constitutes acceptance of the updated policy.`}
        </Section>

        <Section title="Contact">
          {`If you have questions about this privacy policy or how your data is handled, please contact us at:\n\nhello@grimoire.app`}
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

  updated: {
    fontFamily: F.displayItalic,
    fontSize: 14,
    color: theme.textMuted,
    marginTop: 20,
    marginBottom: 12,
  },
  intro: {
    fontFamily: F.displayItalic,
    fontSize: 17,
    color: theme.textSecondary,
    lineHeight: 26,
    marginBottom: 28,
  },

  section: { marginBottom: 28 },
  sectionTitle: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#CBB27A', textTransform: 'uppercase' as const, marginBottom: 10 },
  sectionBody: {
    fontFamily: F.sans,
    fontSize: 14,
    color: theme.textSecondary,
    lineHeight: 22,
  },

  footer: { alignItems: 'center', paddingTop: 16, gap: 8 },
  footerGlyph: { fontFamily: F.sans, fontSize: 24, color: theme.primary },
  footerText: {
    fontFamily: F.displayItalic,
    fontSize: 15,
    color: theme.textMuted,
  },
});
