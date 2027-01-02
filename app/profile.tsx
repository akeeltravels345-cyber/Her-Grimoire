import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, Switch, Platform, Modal, Share } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncedSetItem, secureWithEmail, deleteAccount } from '../services/practiceSync';
import { supabase } from '../services/supabaseClient';
import { inviteLink, trackGrowth } from '../services/attribution';
import { SITE_URL } from '../constants/featureFlags';
import * as Haptics from 'expo-haptics';
import NotificationSettings from '../components/NotificationSettings';
import { useAlert } from '@/template';
import { theme } from '../constants/theme';
import GradientScreen from '../components/GradientScreen';
import { useApp } from '../contexts/AppContext';
import { getComputedStatus } from '../services/mockData';
import Svg, { Circle } from 'react-native-svg';
import ImageUploadButton from '../components/ImageUploadButton';
import ImageDisplay from '../components/ImageDisplay';
import { F } from '../components/rd';
import { exportGrimoire } from '../services/exportGrimoire';

const PROFILE_KEY = 'grimoire_profile';

interface ProfileData {
  firstName: string;
  practiceSince: string;
  tradition: string;
  experienceLevel: string;
  bio: string;
  profileImageUrl?: string;
}

interface SettingsData {
  dailyReminder: boolean;
  ritualReminders: boolean;
  reminderTime: string;
  moonAlerts: boolean;
  planetaryHourAlerts: boolean;
  darkMode: boolean;
  hapticFeedback: boolean;
}

const SETTINGS_KEY = 'grimoire_settings';

const DEFAULT_PROFILE: ProfileData = {
  firstName: '',
  practiceSince: '',
  tradition: '',
  experienceLevel: '',
  bio: '',
};

const DEFAULT_SETTINGS: SettingsData = {
  dailyReminder: true,
  ritualReminders: true,
  reminderTime: '08:00',
  moonAlerts: true,
  planetaryHourAlerts: false,
  darkMode: true,
  hapticFeedback: true,
};

function StatRing({ value, max, size = 64, color = theme.primary, label }: {
  value: number; max: number; size?: number; color?: string; label: string;
}) {
  const progress = Math.min(value / Math.max(max, 1), 1);
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - progress * circumference;
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.surfaceLight} strokeWidth={strokeWidth} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={strokeWidth}
            strokeDasharray={`${circumference}`} strokeDashoffset={strokeDashoffset}
            strokeLinecap="round" fill="none" rotation="-90" origin={`${size / 2},${size / 2}`} />
        </Svg>
        <Text style={{ fontFamily: F.sansSemi, fontSize: 16, color }}>{value}</Text>
      </View>
      <Text style={{ fontFamily: F.sansSemi, fontSize: 10, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { rituals, libraryRituals, categories, manifestations, coreCategories, clearAllData, rescheduleReminders } = useApp();
  const { showAlert } = useAlert();

  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [settings, setSettings] = useState<SettingsData>(DEFAULT_SETTINGS);
  const [isEditing, setIsEditing] = useState(false);
  const [editProfile, setEditProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [previewPhotoUri, setPreviewPhotoUri] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  // Account: practice data is tied to the Supabase identity (anonymous until secured)
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [showSecureForm, setShowSecureForm] = useState(false);
  const [secureEmail, setSecureEmail] = useState('');
  const [securePassword, setSecurePassword] = useState('');
  const [secureError, setSecureError] = useState<string | null>(null);
  const [securing, setSecuring] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (isMountedRef.current) setAccountEmail(data.session?.user?.email || null);
    }).catch(() => {});
  }, []);

  const handleSecureAccount = async () => {
    setSecuring(true);
    setSecureError(null);
    const err = await secureWithEmail(secureEmail, securePassword);
    if (!isMountedRef.current) return;
    setSecuring(false);
    if (err) {
      setSecureError(err);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAccountEmail(secureEmail.trim());
    setShowSecureForm(false);
    showAlert('Grimoire secured', 'Check your inbox to confirm the email. Your practice now syncs to this account.');
  };

  // Track component mount state
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Compute stats inline
  const totalPerformed = rituals.reduce((sum, r) => sum + r.timesPerformed, 0);
  const activeCount = rituals.filter(r => {
    const s = getComputedStatus(r);
    return s === 'scheduled' || s === 'approaching';
  }).length;
  const totalJournalEntries = rituals.reduce((sum, r) => sum + r.journal.length, 0);

  // Streak calculation
  const performedDates = new Set<string>();
  rituals.forEach(r => {
    r.journal.forEach(j => { performedDates.add(j.date.split('T')[0]); });
  });
  let streak = 0;
  const checkDate = new Date();
  for (let i = 0; i < 365; i++) {
    const dateStr = checkDate.toISOString().split('T')[0];
    if (performedDates.has(dateStr)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  const totalManifested = manifestations.filter(m => m.status === 'spilled').length;
  const totalPending = manifestations.filter(m => m.status === 'brewing' || m.status === 'stirring').length;

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(PROFILE_KEY),
      AsyncStorage.getItem(SETTINGS_KEY),
    ]).then(([profileData, settingsData]) => {
      if (profileData) {
        try {
          const parsed = JSON.parse(profileData);
          setProfile(parsed);
          setEditProfile(parsed);
        } catch (error) {
          console.warn('[profile] Failed to parse profile data:', error);
        }
      }
      if (settingsData) {
        try {
          setSettings(JSON.parse(settingsData));
        } catch (error) {
          console.warn('[profile] Failed to parse settings data:', error);
        }
      }
    }).catch(error => {
      console.error('[profile] Error loading profile/settings:', error);
    });
  }, []);

  const saveProfile = () => {
    setProfile(editProfile);
    syncedSetItem(PROFILE_KEY, JSON.stringify(editProfile));
    setIsEditing(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const updateSetting = <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
    Haptics.selectionAsync();
  };

  const handleClearData = () => {
    showAlert(
      'Clear All Practice Data?',
      'This will permanently delete all rituals, manifestations, and journal entries. Your profile and categories will be kept. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: () => {
            clearAllData();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            showAlert('Cleared', 'All practice data has been removed. You can start fresh.');
          },
        },
      ]
    );
  };

  // Pass the book on: her own invite link (anonymous code only), through the
  // share sheet where there is one, otherwise copied to the clipboard.
  const handleInvite = async () => {
    const url = await inviteLink(SITE_URL);
    const message = 'This is where I keep my practice now. I thought of you.';
    try {
      if (Platform.OS === 'web') {
        const nav: any = typeof navigator !== 'undefined' ? navigator : null;
        if (nav?.share) {
          await nav.share({ title: 'Grimoire', text: message, url });
        } else if (nav?.clipboard) {
          await nav.clipboard.writeText(url);
          showAlert('Link copied', 'Your invite link is copied. Paste it to someone who practices.');
        }
      } else {
        await Share.share({ message: `${message} ${url}` });
      }
      trackGrowth('invite_share');
    } catch {
      // She closed the share sheet. Nothing to do.
    }
  };

  const handleDeleteAccount = () => {
    showAlert(
      'Delete your account?',
      'This permanently deletes your account, your sign-in, and everything in your practice: rituals, manifestations, journal entries and settings. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete my account',
          style: 'destructive',
          onPress: async () => {
            const err = await deleteAccount();
            if (err) { showAlert('Account not deleted', err); return; }
            await clearAllData();
            await AsyncStorage.multiRemove([PROFILE_KEY, SETTINGS_KEY]).catch(() => {});
            setAccountEmail(null);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            router.replace('/onboarding' as any);
          },
        },
      ]
    );
  };

  const initials = profile.firstName
    ? profile.firstName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '\u2726';

  return (
    <GradientScreen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <MaterialIcons name="chevron-left" size={22} color={theme.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Profile & Settings</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            {profile.profileImageUrl ? (
              <ImageDisplay
                imageUri={profile.profileImageUrl}
                size={80}
                onRemove={() => {
                  const updated = { ...editProfile, profileImageUrl: undefined };
                  setEditProfile(updated);
                  setProfile(updated);
                  syncedSetItem(PROFILE_KEY, JSON.stringify(updated));
                }}
              />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
            {isEditing && (
              <ImageUploadButton
                onImageSelect={(imageUri) => {
                  setPreviewPhotoUri(imageUri);
                }}
                label="Change Photo"
              />
            )}
          </View>

          {isEditing ? (
            <View style={styles.editSection}>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>FIRST NAME</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editProfile.firstName}
                  onChangeText={v => setEditProfile(p => ({ ...p, firstName: v }))}
                  placeholder="Your first name..."
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>TRADITION / PATH</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editProfile.tradition}
                  onChangeText={v => setEditProfile(p => ({ ...p, tradition: v }))}
                  placeholder="e.g., Eclectic, Wiccan, Hoodoo..."
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>EXPERIENCE LEVEL</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editProfile.experienceLevel}
                  onChangeText={v => setEditProfile(p => ({ ...p, experienceLevel: v }))}
                  placeholder="e.g., Just beginning, Established practice..."
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>PRACTICING SINCE</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editProfile.practiceSince}
                  onChangeText={v => setEditProfile(p => ({ ...p, practiceSince: v }))}
                  placeholder="e.g., 2020, 5 years..."
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>BIO</Text>
                <TextInput
                  style={[styles.fieldInput, { minHeight: 80 }]}
                  value={editProfile.bio}
                  onChangeText={v => setEditProfile(p => ({ ...p, bio: v }))}
                  placeholder="A few words about your craft journey..."
                  placeholderTextColor={theme.textMuted}
                  multiline
                  textAlignVertical="top"
                />
              </View>
              <View style={styles.editButtons}>
                <Pressable style={styles.cancelBtn} onPress={() => { setIsEditing(false); setEditProfile(profile); }}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.saveProfileBtn} onPress={saveProfile}>
                  <Text style={styles.saveProfileBtnText}>Save Profile</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.craftName}>{profile.firstName || 'Unnamed Practitioner'}</Text>
              {profile.tradition ? <Text style={styles.tradition}>{profile.tradition}</Text> : null}
              {profile.experienceLevel ? <Text style={styles.practicing}>{({ new: 'Just beginning', exploring: 'Still exploring', established: 'Established practice', seasoned: 'Seasoned practitioner', elder: 'Elder / Teacher' } as Record<string, string>)[profile.experienceLevel] || profile.experienceLevel}</Text> : null}
              {profile.practiceSince ? <Text style={styles.practicing}>Practicing since {profile.practiceSince}</Text> : null}
              {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
              <Pressable style={styles.editBtn} onPress={() => { setIsEditing(true); setEditProfile(profile); }}>
                <MaterialIcons name="edit" size={14} color={theme.primary} />
                <Text style={styles.editBtnText}>Edit Profile</Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Practice Stats */}
        <Text style={styles.sectionTitle}>Practice Summary</Text>
        <View style={styles.statsCard}>
          <View style={styles.statsGrid}>
            <StatRing value={streak} max={30} color={theme.primary} label="Streak" />
            <StatRing value={totalPerformed} max={Math.max(100, totalPerformed)} color={theme.accent} label="Performed" />
            <StatRing value={totalManifested} max={manifestations.length || 1} color={theme.success} label="Manifested" />
            <StatRing value={totalJournalEntries} max={Math.max(50, totalJournalEntries)} color={theme.warning} label="Entries" />
          </View>

          <View style={styles.statsDivider} />

          <View style={styles.statsDetailRow}>
            <View style={styles.statsDetailItem}>
              <Text style={styles.statsDetailValue}>{rituals.length}</Text>
              <Text style={styles.statsDetailLabel}>Total Rituals</Text>
            </View>
            <View style={styles.statsDetailItem}>
              <Text style={styles.statsDetailValue}>{activeCount}</Text>
              <Text style={styles.statsDetailLabel}>In Progress</Text>
            </View>
            <View style={styles.statsDetailItem}>
              <Text style={styles.statsDetailValue}>{totalPending}</Text>
              <Text style={styles.statsDetailLabel}>Awaiting</Text>
            </View>
            <View style={styles.statsDetailItem}>
              <Text style={styles.statsDetailValue}>{categories.length}</Text>
              <Text style={styles.statsDetailLabel}>Categories</Text>
            </View>
          </View>
        </View>

        {/* Practice Management */}
        <Text style={styles.sectionTitle}>Practice Management</Text>
        <View style={styles.settingsCard}>
          <Pressable style={styles.settingRow} onPress={() => router.push('/core-practice-settings')}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="auto-awesome" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Core Practice</Text>
                <Text style={styles.settingDesc}>{coreCategories.length} categories tracking monthly</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={() => router.push('/month-history')}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="auto-stories" size={20} color={'#C9A84C'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Monthly Chronicle</Text>
                <Text style={styles.settingDesc}>Browse your past monthly cycles</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={() => router.push('/manage-categories')}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="tune" size={20} color={theme.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Manage Categories</Text>
                <Text style={styles.settingDesc}>Add or remove practice categories</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={() => router.push('/spell-research')}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="science" size={20} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Spell Research List</Text>
                <Text style={styles.settingDesc}>Spells to explore and add to your grimoire</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={async () => {
            Haptics.selectionAsync();
            const err = await exportGrimoire(libraryRituals, rituals, categories, profile.firstName || undefined);
            if (err) showAlert('Export', err, [{ text: 'OK' }]);
          }} accessibilityRole="button" accessibilityLabel="Export your grimoire">
            <View style={styles.settingInfo}>
              <MaterialIcons name="menu-book" size={20} color={theme.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Export Your Grimoire</Text>
                <Text style={styles.settingDesc}>Your Book of Shadows as a printable PDF</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>
        </View>

        {/* Notification Settings */}
        <Text style={styles.sectionTitle}>Notifications</Text>
        <NotificationSettings />

        {/* Account — practice data is tied to this identity */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.settingsCard}>
          {accountEmail ? (
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <MaterialIcons name="verified-user" size={20} color="#5EBD8A" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingLabel}>Grimoire secured</Text>
                  <Text style={styles.settingDesc}>{accountEmail} · your practice syncs to this account</Text>
                </View>
              </View>
            </View>
          ) : (
            <>
              <Pressable style={styles.settingRow} onPress={() => setShowSecureForm(v => !v)}>
                <View style={styles.settingInfo}>
                  <MaterialIcons name="shield" size={20} color={theme.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingLabel}>Secure your grimoire</Text>
                    <Text style={styles.settingDesc}>Add an email so your practice is safe if you lose this device</Text>
                  </View>
                </View>
                <MaterialIcons name={showSecureForm ? 'expand-less' : 'chevron-right'} size={24} color={theme.textMuted} />
              </Pressable>
              {showSecureForm ? (
                <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
                  <TextInput
                    style={styles.accountInput}
                    value={secureEmail}
                    onChangeText={setSecureEmail}
                    placeholder="you@example.com"
                    placeholderTextColor={theme.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                  <TextInput
                    style={styles.accountInput}
                    value={securePassword}
                    onChangeText={setSecurePassword}
                    placeholder="Choose a password (8+ characters)"
                    placeholderTextColor={theme.textMuted}
                    secureTextEntry
                  />
                  {secureError ? <Text style={{ fontFamily: F.sans, fontSize: 12, color: theme.error }}>{secureError}</Text> : null}
                  <Pressable
                    style={[styles.secureBtn, (!secureEmail.trim() || securePassword.length < 8 || securing) && { opacity: 0.4 }]}
                    disabled={!secureEmail.trim() || securePassword.length < 8 || securing}
                    onPress={handleSecureAccount}
                  >
                    <Text style={styles.secureBtnText}>{securing ? 'Securing…' : 'Secure my grimoire'}</Text>
                  </Pressable>
                  <Text style={styles.settingDesc}>Same practice, same Circle name, now recoverable from any device.</Text>
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* Help */}
        <Text style={styles.sectionTitle}>Help</Text>
        <View style={styles.settingsCard}>
          <Pressable style={styles.settingRow} onPress={handleInvite} accessibilityRole="button" accessibilityLabel="Pass the book on">
            <View style={styles.settingInfo}>
              <MaterialIcons name="auto-stories" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Pass the book on</Text>
                <Text style={styles.settingDesc}>Send Grimoire to a witch you know</Text>
              </View>
            </View>
            <MaterialIcons name="ios-share" size={22} color={theme.textMuted} />
          </Pressable>
          <Pressable style={styles.settingRow} onPress={() => router.push('/support' as any)}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="forum" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Support & Feedback</Text>
                <Text style={styles.settingDesc}>Report a problem or request a feature</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>
        </View>

        {/* Data Management */}
        <Text style={styles.sectionTitle}>Data</Text>
        <View style={styles.settingsCard}>
          <Pressable style={styles.settingRow} onPress={() => router.push('/deleted-rituals' as any)}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="nightlight-round" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Recently Deleted</Text>
                <Text style={styles.settingDesc}>Restore rituals deleted in the last 30 days</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={handleClearData}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="delete-sweep" size={20} color={theme.error} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: theme.error }]}>Clear All Practice Data</Text>
                <Text style={styles.settingDesc}>Remove all rituals, manifestations, and journal entries</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.error + '60'} />
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={handleDeleteAccount} accessibilityRole="button" accessibilityLabel="Delete account">
            <View style={styles.settingInfo}>
              <MaterialIcons name="person-remove" size={20} color={theme.error} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: theme.error }]}>Delete Account</Text>
                <Text style={styles.settingDesc}>Permanently delete your account and all of your data</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.error + '60'} />
          </Pressable>
        </View>

        {/* About */}
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="auto-awesome" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Grimoire</Text>
                <Text style={styles.settingDesc}>Your Witchcraft Practice Companion</Text>
              </View>
            </View>
            <Pressable onLongPress={() => router.push('/director' as any)} delayLongPress={1200} hitSlop={10}>
              <Text style={{ fontFamily: F.sansMedium, fontSize: 12, color: theme.textMuted }}>v1.0</Text>
            </Pressable>
          </View>

          <View style={styles.settingDivider} />

          <Pressable style={styles.settingRow} onPress={() => router.push('/privacy-policy')}>
            <View style={styles.settingInfo}>
              <MaterialIcons name="privacy-tip" size={20} color={theme.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Privacy Policy</Text>
                <Text style={styles.settingDesc}>How we handle your data</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={theme.textMuted} />
          </Pressable>
        </View>
      </ScrollView>

      {/* Photo Preview Modal */}
      <Modal
        visible={!!previewPhotoUri}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPreviewPhotoUri(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Preview Photo</Text>
            {previewPhotoUri && (
              <Image
                source={{ uri: previewPhotoUri }}
                style={styles.previewImage}
                contentFit="cover"
              />
            )}
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setPreviewPhotoUri(null)}
              >
                <MaterialIcons name="close" size={20} color={theme.textSecondary} />
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.confirmButton]}
                onPress={() => {
                  if (previewPhotoUri) {
                    setEditProfile(p => ({ ...p, profileImageUrl: previewPhotoUri }));
                    setPreviewPhotoUri(null);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }
                }}
              >
                <MaterialIcons name="check" size={20} color={theme.background} />
                <Text style={styles.confirmButtonText}>Use This Photo</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </GradientScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border },
  headerBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 12, letterSpacing: 2.2, color: '#A898BE', textTransform: 'uppercase' as const },


  // Profile Card
  profileCard: { backgroundColor: theme.surface, borderRadius: theme.radius.lg, padding: 24, marginTop: 16, alignItems: 'center', ...theme.shadows.card },
  avatarContainer: { marginBottom: 16 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: theme.primary + '20', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.primary + '50' },
  avatarText: { fontFamily: F.display, fontSize: 33, color: theme.primary },
  craftName: { fontFamily: F.display, fontSize: 25, color: theme.textPrimary, marginBottom: 4, textAlign: 'center' },
  tradition: { fontFamily: F.sansSemi, fontSize: 13, color: theme.accent, marginBottom: 4 },
  practicing: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textSecondary, marginBottom: 8 },
  bio: { fontFamily: F.displayItalic, fontSize: 16, color: theme.textSecondary, lineHeight: 22, textAlign: 'center', marginBottom: 12, paddingHorizontal: 8 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: theme.primary + '40', marginTop: 8 },
  editBtnText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.primary },

  // Edit Section
  editSection: { width: '100%', gap: 4 },
  field: { marginBottom: 12 },
  fieldLabel: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', textTransform: 'uppercase' as const, marginBottom: 6 },
  fieldInput: { fontFamily: F.sans, backgroundColor: theme.surfaceLight, borderRadius: theme.radius.sm, padding: 12, fontSize: 15, color: theme.textPrimary, borderWidth: 1, borderColor: theme.border },
  editButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.border, alignItems: 'center' },
  cancelBtnText: { fontFamily: F.sansSemi, fontSize: 14, color: theme.textSecondary },
  saveProfileBtn: { backgroundColor: '#D9C2E8', borderRadius: 999, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', flex: 1 },
  saveProfileBtnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#1A0D33' },

  // Section
  sectionTitle: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#CBB27A', textTransform: 'uppercase' as const, marginTop: 28, marginBottom: 12 },
  accountInput: { fontFamily: F.sans, fontSize: 14, color: '#F5D5E0', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)' },
  secureBtn: { backgroundColor: theme.primary, borderRadius: 10, paddingVertical: 12, alignItems: 'center' as const },
  secureBtnText: { fontFamily: F.sansMedium, fontSize: 14, color: '#1C0E3A' },


  // Stats Card
  statsCard: { backgroundColor: theme.surface, borderRadius: theme.radius.lg, padding: 20, ...theme.shadows.card },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-around' },
  statsDivider: { height: 1, backgroundColor: theme.border, marginVertical: 16 },
  statsDetailRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statsDetailItem: { alignItems: 'center' },
  statsDetailValue: { fontFamily: F.sansSemi, fontSize: 18, color: theme.textPrimary, marginBottom: 2 },
  statsDetailLabel: { fontFamily: F.sansSemi, fontSize: 10, color: theme.textMuted, textTransform: 'uppercase' as const, letterSpacing: 0.5 },

  // Settings Card
  settingsCard: { backgroundColor: theme.surface, borderRadius: theme.radius.lg, ...theme.shadows.card, overflow: 'hidden' },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16 },
  settingInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  settingLabel: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary },
  settingDesc: { fontFamily: F.sansMedium, fontSize: 12, color: theme.textMuted, marginTop: 2 },
  settingDivider: { height: 1, backgroundColor: theme.border, marginHorizontal: 16 },

  // Photo Preview Modal
  modalOverlay: { flex: 1, backgroundColor: theme.background + 'E6', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  modalContent: { backgroundColor: theme.surface, borderRadius: theme.radius.lg, overflow: 'hidden', ...theme.shadows.card, width: '100%', maxWidth: 320 },
  modalTitle: { fontFamily: F.sansSemi, fontSize: 16, color: theme.textPrimary, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  previewImage: { width: '100%', height: 320, marginVertical: 8 },
  modalButtons: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
  modalButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: theme.radius.md },
  cancelButton: { backgroundColor: theme.surfaceLight, borderWidth: 1, borderColor: theme.border },
  cancelButtonText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.textSecondary },
  confirmButton: { backgroundColor: theme.primary },
  confirmButtonText: { fontFamily: F.sansSemi, fontSize: 13, color: theme.background },
});
