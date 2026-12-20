import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, ScrollView,
  Animated, Easing, Platform, KeyboardAvoidingView, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncedSetItem, secureWithEmail } from '../services/practiceSync';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { DEMO_SEED_ENABLED, DEMO_APP_URL } from '../constants/featureFlags';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_CATEGORIES, DEFAULT_CATEGORY_COLORS, DEFAULT_DEITY_COLORS, AVAILABLE_ICONS, AVAILABLE_COLORS } from '../constants/config';
import { F, C, Moon } from '../components/rd';

const { width: SCREEN_W } = Dimensions.get('window');
const PROFILE_KEY = 'grimoire_profile';
const DRAFT_KEY = 'grimoire_onboarding_draft';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Experience levels ─────────────────────────────────────────────────────────
const EXPERIENCE_LEVELS = [
  { id: 'new',        label: 'Just beginning',      sub: 'New to witchcraft & ritual practice' },
  { id: 'exploring',  label: 'Still exploring',      sub: 'Learning my path, dabbling in traditions' },
  { id: 'established',label: 'Established practice', sub: 'Consistent rituals, know my craft' },
  { id: 'seasoned',   label: 'Seasoned practitioner',sub: 'Years of dedicated practice behind me' },
  { id: 'elder',      label: 'Elder / Teacher',      sub: 'I guide others in their craft too' },
];

// ── Traditions ────────────────────────────────────────────────────────────────
const TRADITIONS = [
  'Eclectic',
  'Wiccan',
  'Traditional Witchcraft',
  'Hoodoo / Rootwork',
  'Green Witch',
  'Kitchen Witch',
  'Hedge Witch',
  'Chaos Magick',
  'Ceremonial Magick',
  'Secular Witchcraft',
  'Hellenic / Greek',
  'Norse / Heathen',
  'Vodou / Voodoo',
  'Santería / Lucumí',
  'Brujería',
  'Other',
];

// ── Animated star background ──────────────────────────────────────────────────
function StarDot({ delay, x, y, size }: { delay: number; x: number; y: number; size: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0.7, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.1, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ).start();
    }, delay);
    return () => clearTimeout(t);
  }, []);
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: '#C9A0DC', opacity }}
    />
  );
}

const STARS = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  x: Math.random() * SCREEN_W,
  y: Math.random() * 800,
  size: Math.random() * 2.5 + 1,
  delay: Math.random() * 2500,
}));

// ── Breathing moon ────────────────────────────────────────────────────────────
function AnimatedMoon() {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.07, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.0, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return <Animated.View style={{ marginTop: 10, marginBottom: 26, transform: [{ scale }] }}><Moon size={190} hero phaseIndex={4} /></Animated.View>;
}

// ── Step dots ─────────────────────────────────────────────────────────────────
function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i < current ? styles.dotDone : i === current ? styles.dotActive : styles.dotInactive,
          ]}
        />
      ))}
    </View>
  );
}

// ── Category card ─────────────────────────────────────────────────────────────
function CategoryCard({ cat, color: colorProp, selected, onToggle, onDelete }: {
  cat: typeof DEFAULT_CATEGORIES[0]; color?: string; selected: boolean; onToggle: () => void; onDelete?: () => void;
}) {
  const color = colorProp || DEFAULT_CATEGORY_COLORS[cat.id] || theme.primary;
  return (
    <Pressable
      onPress={onToggle}
      style={[styles.catCard, selected && { borderColor: color, backgroundColor: color + '18' }]}
    >
      <View style={[styles.catIcon, { backgroundColor: color + '22' }]}>
        <MaterialIcons name={cat.icon as any} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.catName, selected && { color }]}>{cat.name}</Text>
        <Text style={styles.catDesc} numberOfLines={1}>{cat.description}</Text>
      </View>
      {selected
        ? <MaterialIcons name="check-circle" size={20} color={color} />
        : <View style={styles.catUnchecked} />
      }
      {onDelete ? (
        <Pressable onPress={onDelete} hitSlop={10} style={{ marginLeft: 6 }}>
          <MaterialIcons name="close" size={18} color={theme.textMuted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
const TOTAL_STEPS = 7; // 0=welcome 1=name 2=path+level 3=pillars 4=deities 5=secure 6=ready

export default function OnboardingScreen() {
  const router = useRouter();
  const { setCoreCategories, markOnboarded, addDeity, addCategory, deleteCategory } = useApp();

  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [tradition, setTradition] = useState('');
  const [customTradition, setCustomTradition] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  // Editable pillar list: starts from the defaults, user can add or delete.
  const [pillars, setPillars] = useState(() =>
    DEFAULT_CATEGORIES.map(c => ({ ...c, color: DEFAULT_CATEGORY_COLORS[c.id] || theme.primary }))
  );
  const [newPillarName, setNewPillarName] = useState('');
  const [selectedDeities, setSelectedDeities] = useState<string[]>([]);
  const [currentDeityInput, setCurrentDeityInput] = useState('');

  // Secure step: attaches email + password to the silent identity so the
  // practice is recoverable from another device. Skippable; Profile has the
  // same form for later.
  const [secureEmail, setSecureEmail] = useState('');
  const [securePassword, setSecurePassword] = useState('');
  const [secureError, setSecureError] = useState<string | null>(null);
  const [secureEmailError, setSecureEmailError] = useState<string | null>(null);
  const [securePasswordError, setSecurePasswordError] = useState<string | null>(null);
  const [showSecurePassword, setShowSecurePassword] = useState(false);
  const [securing, setSecuring] = useState(false);
  const [securedEmail, setSecuredEmail] = useState<string | null>(null);

  // ── Draft persistence: a mid-onboarding reload resumes where it left off.
  // The draft never includes the password. Cleared once the account exists
  // (handleSecure) and at finish.
  const [draftLoaded, setDraftLoaded] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY).then(raw => {
      if (raw) {
        try {
          const d = JSON.parse(raw);
          if (typeof d.step === 'number' && d.step > 0 && d.step < TOTAL_STEPS) setStep(d.step);
          if (typeof d.firstName === 'string') setFirstName(d.firstName);
          if (typeof d.tradition === 'string') setTradition(d.tradition);
          if (typeof d.customTradition === 'string') setCustomTradition(d.customTradition);
          if (typeof d.experienceLevel === 'string') setExperienceLevel(d.experienceLevel);
          if (Array.isArray(d.selectedCats)) setSelectedCats(d.selectedCats);
          if (Array.isArray(d.pillars) && d.pillars.length > 0) setPillars(d.pillars);
          if (Array.isArray(d.selectedDeities)) setSelectedDeities(d.selectedDeities);
          if (typeof d.secureEmail === 'string') setSecureEmail(d.secureEmail);
        } catch {}
      }
      setDraftLoaded(true);
    }).catch(() => setDraftLoaded(true));
  }, []);
  useEffect(() => {
    if (!draftLoaded) return;
    AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({
      step, firstName, tradition, customTradition, experienceLevel,
      selectedCats, pillars, selectedDeities, secureEmail,
    })).catch(() => {});
  }, [draftLoaded, step, firstName, tradition, customTradition, experienceLevel, selectedCats, pillars, selectedDeities, secureEmail]);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const transition = (next: number) => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 160, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: -24, duration: 160, useNativeDriver: true }),
    ]).start(() => {
      setStep(next);
      slideAnim.setValue(24);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    });
  };

  const next = () => { Haptics.selectionAsync(); transition(step + 1); };
  const back = () => { Haptics.selectionAsync(); transition(step - 1); };

  const toggleCat = (id: string) => {
    Haptics.selectionAsync();
    setSelectedCats(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  };

  const addPillar = () => {
    const name = newPillarName.trim();
    if (!name) return;
    const id = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    if (!id || pillars.some(p => p.id === id)) { setNewPillarName(''); return; }
    Haptics.selectionAsync();
    const color = AVAILABLE_COLORS[pillars.length % AVAILABLE_COLORS.length];
    setPillars(prev => [...prev, { id, name, icon: 'auto-awesome', description: 'Your own pillar', color }]);
    setSelectedCats(prev => [...prev, id]);
    setNewPillarName('');
  };

  const removePillar = (id: string) => {
    Haptics.selectionAsync();
    setPillars(prev => prev.filter(p => p.id !== id));
    setSelectedCats(prev => prev.filter(c => c !== id));
  };

  const addDeityName = () => {
    const trimmed = currentDeityInput.trim();
    if (trimmed.length > 0 && !selectedDeities.includes(trimmed)) {
      Haptics.selectionAsync();
      setSelectedDeities(prev => [...prev, trimmed]);
      setCurrentDeityInput('');
    }
  };

  const removeDeityName = (name: string) => {
    Haptics.selectionAsync();
    setSelectedDeities(prev => prev.filter(d => d !== name));
  };

  const selectTradition = (t: string) => {
    Haptics.selectionAsync();
    setTradition(t === tradition ? '' : t);
    if (t !== 'Other') setCustomTradition('');
  };

  const selectLevel = (id: string) => {
    Haptics.selectionAsync();
    setExperienceLevel(id);
  };

  const handleSecure = async () => {
    // Inline validation with messages, not a silently disabled button.
    const emailOk = EMAIL_RE.test(secureEmail.trim());
    const passOk = securePassword.length >= 8;
    setSecureEmailError(emailOk ? null : 'Enter a valid email address.');
    setSecurePasswordError(passOk ? null : 'Password must be at least 8 characters.');
    if (!emailOk || !passOk || securing) return;
    setSecuring(true);
    setSecureError(null);
    const err = await secureWithEmail(secureEmail, securePassword);
    setSecuring(false);
    if (err) {
      setSecureError(err);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSecuredEmail(secureEmail.trim());
    AsyncStorage.removeItem(DRAFT_KEY).catch(() => {}); // account exists; draft done
    transition(step + 1);
  };

  // Custom pillars become real categories, removed defaults are deleted,
  // and the selection becomes the core set.
  const applyPillars = () => {
    pillars.forEach(p => {
      if (!DEFAULT_CATEGORIES.some(d => d.id === p.id)) {
        addCategory({ id: p.id, name: p.name, icon: p.icon, description: p.description }, p.color);
      }
    });
    DEFAULT_CATEGORIES.forEach(d => {
      if (!pillars.some(p => p.id === d.id)) deleteCategory(d.id);
    });
    const cats = selectedCats.length > 0 ? selectedCats : pillars.slice(0, 3).map(p => p.id);
    setCoreCategories(cats);
  };

  const handleFinish = async () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const resolvedTradition = tradition === 'Other' ? customTradition.trim() : tradition;

      // Persist full profile
      const existing = await AsyncStorage.getItem(PROFILE_KEY);
      const profile = existing ? (() => {
        try {
          return JSON.parse(existing);
        } catch (e) {
          console.warn('[onboarding] Failed to parse existing profile:', e);
          return {};
        }
      })() : {};

      await syncedSetItem(PROFILE_KEY, JSON.stringify({
        ...profile,
        firstName: firstName.trim(),
        tradition: resolvedTradition,
        experienceLevel,
      }));

      applyPillars();

      // Add selected deities (custom names from user input)
      selectedDeities.forEach((deityName, i) => {
        addDeity({
          id: deityName.toLowerCase().replace(/\s+/g, '_'),
          name: deityName,
          icon: 'flare',
          description: `Personal deity or spiritual guide`,
        }, AVAILABLE_COLORS[i % AVAILABLE_COLORS.length]);
      });

      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      markOnboarded();
      router.replace('/(tabs)');
    } catch (error) {
      console.error('[onboarding] Error saving profile:', error);
      // Continue anyway - user can still use the app with defaults
      applyPillars();

      // Add selected deities (custom names from user input)
      selectedDeities.forEach((deityName, i) => {
        addDeity({
          id: deityName.toLowerCase().replace(/\s+/g, '_'),
          name: deityName,
          icon: 'flare',
          description: `Personal deity or spiritual guide`,
        }, AVAILABLE_COLORS[i % AVAILABLE_COLORS.length]);
      });

      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      markOnboarded();
      router.replace('/(tabs)');
    }
  };

  const nameOk = firstName.trim().length > 0;
  const pathOk = experienceLevel !== ''; // tradition is optional, level is required
  const displayName = firstName.trim() || 'Practitioner';
  const resolvedTradition = tradition === 'Other' ? customTradition.trim() : tradition;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={['rgba(155,109,181,0.22)', 'rgba(100,60,160,0.1)', 'transparent']}
        locations={[0, 0.5, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', inset: 0, zIndex: 0 }}
        pointerEvents="none"
      />
      <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
        {STARS.map(s => <StarDot key={s.id} x={s.x} y={s.y} size={s.size} delay={s.delay} />)}
      </View>

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'position'}>

          {/* Top bar */}
          <View style={styles.topRow}>
            {step > 0
              ? <Pressable onPress={back} style={styles.backBtn} hitSlop={12}>
                  <MaterialIcons name="chevron-left" size={20} color={theme.textMuted} />
                </Pressable>
              : <View style={{ width: 40 }} />
            }
            <StepDots current={step} total={TOTAL_STEPS} />
            <View style={{ width: 40 }} />
          </View>

          <Animated.View style={[{ flex: 1 }, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

            {/* ─────────────── STEP 0 — Welcome ─────────────── */}
            {step === 0 && (
              <ScrollView contentContainerStyle={styles.stepWrap} showsVerticalScrollIndicator={false}>
                <AnimatedMoon />
                <Text style={styles.appName}>Grimoire</Text>
                <Text style={styles.tagline}>Your witchcraft practice,{'\n'}illuminated.</Text>
                <Text style={styles.body}>
                  Track rituals, set intentions, cast your spells, and watch your work unfold. All in one sacred space.
                </Text>

                <View style={styles.featureList}>
                  {[
                    { icon: 'auto-fix-high', text: 'Ritual tracking & scheduling' },
                    { icon: 'stars',         text: 'Monthly intentions & review' },
                    { icon: 'auto-awesome',  text: 'Manifestation journaling' },
                    { icon: 'nightlight-round', text: 'Moon phase awareness' },
                  ].map(f => (
                    <View key={f.text} style={styles.featureRow}>
                      <MaterialIcons name={f.icon as any} size={18} color={theme.primary} />
                      <Text style={styles.featureText}>{f.text}</Text>
                    </View>
                  ))}
                </View>

                <Pressable style={styles.btn} onPress={next}>
                  <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                    <Text style={styles.btnText}>Begin your practice</Text>
                  </LinearGradient>
                </Pressable>

                <Text style={styles.finePrint}>
                  Free to start. You'll create an account at the end to save your grimoire.
                </Text>
                <Pressable onPress={() => router.push('/sign-in' as any)} hitSlop={10} style={{ marginTop: 12 }}>
                  <Text style={styles.authLink}>Already have an account? Sign in</Text>
                </Pressable>
                {!DEMO_SEED_ENABLED && Platform.OS === 'web' ? (
                  <Pressable
                    onPress={() => { if (typeof window !== 'undefined') window.open(DEMO_APP_URL, '_blank'); }}
                    hitSlop={10}
                    style={{ marginTop: 10 }}
                  >
                    <Text style={styles.authLink}>Just looking? Explore the demo</Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            )}

            {/* ─────────────── STEP 1 — Name ─────────────── */}
            {step === 1 && (
              <View style={styles.stepWrap}>
                <Moon size={120} hero phaseIndex={1} style={{ marginBottom: 22, marginTop: 6 }} />
                <Text style={styles.stepTitle}>What shall we call you?</Text>
                <Text style={styles.stepSub}>Your name or craft name. This is your space.</Text>

                <View style={{ width: '100%' }}>
                  <Text style={styles.fieldLabelSm}>FIRST NAME</Text>
                </View>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.nameInput}
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="e.g. Luna"
                    placeholderTextColor={theme.textMuted}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={() => { if (nameOk) next(); }}
                  />
                </View>

                <Pressable style={[styles.btn, !nameOk && styles.btnDisabled]} onPress={nameOk ? next : undefined}>
                  <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                    <Text style={styles.btnText}>Continue</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            )}

            {/* ─────────────── STEP 2 — Path & Level ─────────────── */}
            {step === 2 && (
              <View style={[styles.stepWrap, { flex: 1 }]}>
                <Moon size={52} phaseIndex={2} style={{ marginBottom: 12 }} />
                <Text style={styles.stepTitle}>Tell us about your path</Text>
                <Text style={styles.stepSub}>Helps us understand who practices with Grimoire.</Text>

                <ScrollView style={{ flex: 1, width: '100%' }} showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled">

                  {/* Tradition */}
                  <Text style={styles.fieldLabel}>TRADITION / PATH  <Text style={styles.optional}>(optional)</Text></Text>
                  <View style={styles.chipWrap}>
                    {TRADITIONS.map(t => (
                      <Pressable
                        key={t}
                        onPress={() => selectTradition(t)}
                        style={[styles.chip, tradition === t && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, tradition === t && styles.chipTextActive]}>{t === 'Other' ? 'Add New' : t}</Text>
                      </Pressable>
                    ))}
                  </View>

                  {tradition === 'Other' && (
                    <View style={styles.inputBox}>
                      <TextInput
                        style={styles.inlineInput}
                        value={customTradition}
                        onChangeText={setCustomTradition}
                        placeholder="Describe your tradition..."
                        placeholderTextColor={theme.textMuted}
                        autoFocus
                      />
                    </View>
                  )}

                  {/* Experience level */}
                  <Text style={[styles.fieldLabel, { marginTop: 24 }]}>WHERE ARE YOU IN YOUR PRACTICE?</Text>
                  <View style={styles.levelList}>
                    {EXPERIENCE_LEVELS.map(lv => (
                      <Pressable
                        key={lv.id}
                        onPress={() => selectLevel(lv.id)}
                        style={[styles.levelCard, experienceLevel === lv.id && styles.levelCardActive]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.levelLabel, experienceLevel === lv.id && { color: theme.primary }]}>
                            {lv.label}
                          </Text>
                          <Text style={styles.levelSub}>{lv.sub}</Text>
                        </View>
                        {experienceLevel === lv.id
                          ? <MaterialIcons name="radio-button-checked" size={20} color={theme.primary} />
                          : <MaterialIcons name="radio-button-unchecked" size={20} color={theme.textMuted} />
                        }
                      </Pressable>
                    ))}
                  </View>

                  <View style={{ height: 120 }} />
                </ScrollView>

                {/* Sticky CTA */}
                <View style={styles.stickyBottom}>
                  <Pressable style={[styles.btn, !pathOk && styles.btnDisabled]} onPress={pathOk ? next : undefined}>
                    <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                      <Text style={styles.btnText}>Continue</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </View>
            )}

            {/* ─────────────── STEP 3 — Pillars ─────────────── */}
            {step === 3 && (
              <View style={[styles.stepWrap, { flex: 1 }]}>
                <PillarStars />
                <Text style={styles.stepTitle}>Your sacred pillars</Text>
                <Text style={styles.stepSub}>Choose the areas you want to track each month. Adjust anytime.</Text>

                <ScrollView style={{ flex: 1, width: '100%' }} showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled">
                  <View style={styles.catList}>
                    {pillars.map(cat => (
                      <CategoryCard
                        key={cat.id}
                        cat={cat}
                        color={cat.color}
                        selected={selectedCats.includes(cat.id)}
                        onToggle={() => toggleCat(cat.id)}
                        onDelete={() => removePillar(cat.id)}
                      />
                    ))}
                  </View>

                  {/* Add your own pillar */}
                  <View style={[styles.inputBox, { marginTop: 14, marginBottom: 0 }]}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        style={[styles.inlineInput, { flex: 1 }]}
                        value={newPillarName}
                        onChangeText={setNewPillarName}
                        placeholder="Add your own pillar..."
                        placeholderTextColor={theme.textMuted}
                        returnKeyType="done"
                        onSubmitEditing={addPillar}
                      />
                      <Pressable
                        style={[styles.addDeityBtn, !newPillarName.trim() && { opacity: 0.5 }]}
                        onPress={addPillar}
                        disabled={!newPillarName.trim()}
                      >
                        <MaterialIcons name="add" size={20} color={theme.background} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={{ height: 120 }} />
                </ScrollView>

                <View style={styles.stickyBottom}>
                  <Pressable style={styles.btn} onPress={next}>
                    <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                      <Text style={styles.btnText}>
                        {selectedCats.length > 0
                          ? `Set ${selectedCats.length} pillar${selectedCats.length > 1 ? 's' : ''}`
                          : 'Choose later'}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </View>
            )}

            {/* ─────────────── STEP 4 — Deities ─────────────── */}
            {step === 4 && (
              <View style={[styles.stepWrap, { flex: 1 }]}>
                <View style={{ marginTop: 4, marginBottom: 16 }}>
                  <MaterialIcons name="flare" size={44} color={theme.primary} />
                </View>
                <Text style={styles.stepTitle}>Your spiritual allies</Text>
                <Text style={styles.stepSub}>Add the names of deities, spirits, or guides you work with.</Text>

                <ScrollView style={{ flex: 1, width: '100%' }} showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled">

                  {/* Input field for deity names */}
                  <View style={styles.inputBox}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        style={[styles.inlineInput, { flex: 1 }]}
                        value={currentDeityInput}
                        onChangeText={setCurrentDeityInput}
                        placeholder="e.g., Hecate, Brigid, Odin..."
                        placeholderTextColor={theme.textMuted}
                        returnKeyType="done"
                        onSubmitEditing={addDeityName}
                      />
                      <Pressable
                        style={[styles.addDeityBtn, !currentDeityInput.trim() && { opacity: 0.5 }]}
                        onPress={addDeityName}
                        disabled={!currentDeityInput.trim()}
                      >
                        <MaterialIcons name="add" size={20} color={theme.background} />
                      </Pressable>
                    </View>
                  </View>

                  {/* Display added deities as chips */}
                  {selectedDeities.length > 0 && (
                    <View style={{ marginTop: 16, marginBottom: 16 }}>
                      <Text style={styles.fieldLabel}>YOUR ALLIES ({selectedDeities.length})</Text>
                      <View style={[styles.chipWrap, { marginTop: 8 }]}>
                        {selectedDeities.map(deityName => (
                          <View
                            key={deityName}
                            style={{
                              backgroundColor: theme.primary + '22',
                              borderColor: theme.primary + '50',
                              borderWidth: 1,
                              borderRadius: 20,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Text style={{ fontFamily: F.sansMedium, color: theme.textPrimary, fontSize: 14 }}>
                              {deityName}
                            </Text>
                            <Pressable
                              onPress={() => removeDeityName(deityName)}
                              hitSlop={6}
                            >
                              <MaterialIcons name="close" size={16} color={theme.primary} />
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  <View style={{ height: 120 }} />
                </ScrollView>

                <View style={styles.stickyBottom}>
                  <Pressable style={styles.btn} onPress={next}>
                    <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                      <Text style={styles.btnText}>
                        {selectedDeities.length > 0
                          ? `Add ${selectedDeities.length} guide${selectedDeities.length > 1 ? 's' : ''}`
                          : 'Skip for now'}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </View>
            )}

            {/* ─────────────── STEP 5 - Secure the grimoire ─────────────── */}
            {step === 5 && (
              <ScrollView contentContainerStyle={styles.stepWrap} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={{ marginTop: 4, marginBottom: 16 }}>
                  <MaterialIcons name="shield" size={44} color={theme.primary} />
                </View>
                <Text style={styles.stepTitle}>Secure your grimoire</Text>
                <Text style={styles.stepSub}>
                  Add an email and password so your practice is safe if you lose this device, and follows you to a new one.
                </Text>

                <View style={{ width: '100%', gap: 12, marginTop: 8 }}>
                  <View>
                    <Text style={styles.fieldLabelSm}>EMAIL</Text>
                    <TextInput
                      style={[styles.inputBox, styles.inlineInput, { marginBottom: 0 }]}
                      value={secureEmail}
                      onChangeText={t => { setSecureEmail(t); setSecureError(null); setSecureEmailError(prev => (prev && !EMAIL_RE.test(t.trim()) ? prev : null)); }}
                      onBlur={() => { if (secureEmail.trim() && !EMAIL_RE.test(secureEmail.trim())) setSecureEmailError('Enter a valid email address.'); }}
                      aria-invalid={!!secureEmailError}
                      placeholder="you@example.com"
                      placeholderTextColor={theme.textMuted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                    />
                    {secureEmailError ? <Text style={styles.fieldErrorText} accessibilityLiveRegion="polite">{secureEmailError}</Text> : null}
                  </View>
                  <View>
                    <Text style={styles.fieldLabelSm}>PASSWORD</Text>
                    <View style={styles.pwFieldRow}>
                      <TextInput
                        style={[styles.inlineInput, { flex: 1 }]}
                        value={securePassword}
                        onChangeText={t => { setSecurePassword(t); setSecureError(null); setSecurePasswordError(prev => (prev && t.length < 8 ? prev : null)); }}
                        onBlur={() => { if (securePassword.length > 0 && securePassword.length < 8) setSecurePasswordError('Password must be at least 8 characters.'); }}
                        aria-invalid={!!securePasswordError}
                        placeholder="At least 8 characters"
                        placeholderTextColor={theme.textMuted}
                        secureTextEntry={!showSecurePassword}
                        autoCapitalize="none"
                        returnKeyType="done"
                        onSubmitEditing={handleSecure}
                      />
                      <Pressable onPress={() => setShowSecurePassword(s => !s)} hitSlop={10} style={{ paddingHorizontal: 12 }}>
                        <MaterialIcons name={showSecurePassword ? 'visibility-off' : 'visibility'} size={20} color={theme.textMuted} />
                      </Pressable>
                    </View>
                    {securePasswordError ? <Text style={styles.fieldErrorText} accessibilityLiveRegion="polite">{securePasswordError}</Text> : null}
                  </View>
                  {secureError ? (
                    <Text style={{ fontFamily: F.sans, fontSize: 12, color: theme.error, textAlign: 'center' }}>{secureError}</Text>
                  ) : null}
                </View>

                <Pressable style={[styles.btn, securing && { opacity: 0.45 }]} onPress={handleSecure} disabled={securing}>
                  <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                    <Text style={styles.btnText}>{securing ? 'Securing…' : 'Secure my grimoire'}</Text>
                  </LinearGradient>
                </Pressable>

                <Text style={{ fontFamily: F.sans, fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 14, lineHeight: 18 }}>
                  This email and password are how you sign back in on a new device. We'll send a confirmation email; you can verify it whenever suits, it doesn't block anything here.
                </Text>

                <Text style={{ fontFamily: F.sans, fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 12 }}>
                  By continuing you agree to the{' '}
                  <Text style={styles.inlineLink} onPress={() => router.push('/terms-of-service' as any)}>Terms of Service</Text>
                  {' '}and{' '}
                  <Text style={styles.inlineLink} onPress={() => router.push('/privacy-policy' as any)}>Privacy Policy</Text>.
                </Text>

                <Pressable onPress={() => router.push('/sign-in' as any)} hitSlop={10} style={{ marginTop: 14, alignSelf: 'center' }}>
                  <Text style={styles.authLink}>Already have an account? Sign in</Text>
                </Pressable>

                {/* Offline escape hatch: only after a failed attempt, so securing
                    stays mandatory whenever the connection works. */}
                {secureError && /network|fetch|connect|configured|offline|timeout|unavailable/i.test(secureError) ? (
                  <Pressable onPress={next} hitSlop={10} style={{ marginTop: 18, alignSelf: 'center' }}>
                    <Text style={{ fontFamily: F.sans, fontSize: 14, color: theme.textMuted, textDecorationLine: 'underline' }}>
                      Can't connect? Continue offline and secure later in Profile
                    </Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            )}

            {/* ─────────────── STEP 6 — Ready ─────────────── */}
            {step === 6 && (
              <ScrollView contentContainerStyle={styles.stepWrap} showsVerticalScrollIndicator={false}>
                <Moon size={150} hero phaseIndex={4} style={{ marginBottom: 20 }} />
                <Text style={styles.stepTitle}>Welcome, {displayName}.</Text>
                <Text style={styles.stepSub}>Your grimoire is ready. Your practice starts now.</Text>

                <View style={styles.summaryCard}>
                  <SummaryRow icon="person" text={firstName.trim()} />
                  {resolvedTradition ? <SummaryRow icon="auto-fix-high" text={resolvedTradition} /> : null}
                  {experienceLevel ? (
                    <SummaryRow
                      icon="trending-up"
                      text={EXPERIENCE_LEVELS.find(l => l.id === experienceLevel)?.label || ''}
                    />
                  ) : null}
                  {selectedCats.length > 0 ? (
                    <SummaryRow
                      icon="auto-awesome"
                      text={selectedCats
                        .map(id => pillars.find(c => c.id === id)?.name)
                        .filter(Boolean)
                        .join(' · ')}
                    />
                  ) : null}
                  {securedEmail ? <SummaryRow icon="shield" color={theme.primary} text={`Secured as ${securedEmail}`} /> : null}
                  <SummaryRow icon="nightlight-round" color={theme.accent} text="Moon phase awareness on" />
                  <SummaryRow icon="stars" color="#C9A84C" text="Monthly intention flow ready" />
                </View>

                <Pressable style={styles.btn} onPress={handleFinish}>
                  <LinearGradient colors={['#D9C2E8', '#D9C2E8']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
                    <Text style={styles.btnText}>Enter the Grimoire</Text>
                  </LinearGradient>
                </Pressable>
              </ScrollView>
            )}

          </Animated.View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function SpiritualBeingCard({ name, description, icon, color, selected, onToggle }: {
  name: string; description: string; icon: string; color: string; selected: boolean; onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      style={[styles.catCard, selected && { borderColor: color, backgroundColor: color + '18' }]}
    >
      <View style={[styles.catIcon, { backgroundColor: color + '22' }]}>
        <MaterialIcons name={icon as any} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.catName, selected && { color }]}>{name}</Text>
        <Text style={styles.catDesc} numberOfLines={1}>{description}</Text>
      </View>
      {selected
        ? <MaterialIcons name="check-circle" size={20} color={color} />
        : <View style={styles.catUnchecked} />
      }
    </Pressable>
  );
}

function SummaryRow({ icon, text, color = theme.primary }: { icon: string; text: string; color?: string }) {
  if (!text) return null;
  return (
    <View style={styles.summaryRow}>
      <MaterialIcons name={icon as any} size={16} color={color} />
      <Text style={styles.summaryText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  dot: { borderRadius: 5 },
  dotDone:     { width: 7,  height: 7,  backgroundColor: theme.primary + 'AA' },
  dotActive:   { width: 10, height: 10, backgroundColor: theme.primary },
  dotInactive: { width: 7,  height: 7,  backgroundColor: 'rgba(255,255,255,0.18)' },

  stepWrap: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },

  // Welcome
  moonGlyph: {
    fontSize: 72, color: theme.primary, marginBottom: 16,
    textShadowColor: 'rgba(201,160,220,0.5)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 30,
  },
  appName: {
    fontSize: 52, color: '#F7EEF9',
    fontFamily: F.display, letterSpacing: 0.5, marginBottom: 10,
    textShadowColor: 'rgba(201,160,220,0.3)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 20,
  },
  tagline: {
    fontFamily: F.displayItalic,
    fontSize: 21, color: theme.textSecondary, textAlign: 'center', lineHeight: 29, marginBottom: 20,
  },
  body: { fontFamily: F.sans, fontSize: 15, color: theme.textMuted, textAlign: 'center', lineHeight: 23, marginBottom: 28 },
  featureList: { width: '100%', gap: 10, marginBottom: 36 },
  featureRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: theme.border,
  },
  featureText: { fontFamily: F.sansMedium, fontSize: 14, color: theme.textSecondary },

  // Step header
  stepGlyph: { fontFamily: F.sans, fontSize: 40, color: theme.primary, marginBottom: 16, marginTop: 8 },
  readyGlyph: {
    fontSize: 52, color: '#C9A84C', marginBottom: 16, marginTop: 8,
    textShadowColor: 'rgba(201,168,76,0.4)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 20,
  },
  stepTitle: {
    fontFamily: F.display,
    fontSize: 30, color: '#F7EEF9', textAlign: 'center', marginBottom: 10,
  },
  stepSub: {
    fontFamily: F.sans,
    fontSize: 15, color: theme.textMuted, textAlign: 'center',
    lineHeight: 22, marginBottom: 28, paddingHorizontal: 4,
  },

  // Inputs
  inputBox: {
    width: '100%', borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)',
    marginBottom: 28,
  },
  nameInput: {
    fontFamily: F.display,
    fontSize: 23, color: '#F7EEF9',
    padding: 16, textAlign: 'center',
  },
  inlineInput: {
    fontFamily: F.display,
    fontSize: 17, color: '#F7EEF9',
    padding: 14,
  },

  // Welcome + account step extras
  finePrint: { fontFamily: F.sans, fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 14 },
  authLink: { fontFamily: F.sans, fontSize: 14, color: theme.textSecondary, textDecorationLine: 'underline' },
  fieldLabelSm: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', marginBottom: 6, alignSelf: 'flex-start' },
  fieldErrorText: { fontFamily: F.sans, fontSize: 12, color: theme.error, marginTop: 6 },
  pwFieldRow: {
    width: '100%', flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.3)',
    borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)',
  },
  inlineLink: { textDecorationLine: 'underline', color: theme.textSecondary },

  // Tradition chips
  fieldLabel:{ fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: '#9F90B8', textTransform: 'uppercase' as const, marginBottom: 12, alignSelf: 'flex-start' },
  optional: { fontFamily: F.sans, fontSize: 10, color: theme.textMuted, textTransform: 'none', letterSpacing: 0 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8, width: '100%' },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1, borderColor: theme.border,
  },
  chipActive: { backgroundColor: theme.primary + '22', borderColor: theme.primary },
  chipText: { fontFamily: F.sansMedium, fontSize: 13, color: theme.textSecondary },
  chipTextActive: { fontFamily: F.sansSemi, color: theme.primaryLight },

  // Experience level cards
  levelList: { width: '100%', gap: 8 },
  levelCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surface, borderRadius: 12,
    padding: 14, borderWidth: 1, borderColor: theme.border,
  },
  levelCardActive: { borderColor: theme.primary, backgroundColor: theme.primary + '12' },
  levelLabel: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary, marginBottom: 2 },
  levelSub: { fontFamily: F.sans, fontSize: 12, color: theme.textMuted, lineHeight: 17 },

  // Category cards
  catList: { width: '100%', gap: 10 },
  catCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.surface, borderRadius: 12,
    padding: 14, borderWidth: 1, borderColor: theme.border,
  },
  catIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  catName: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary, marginBottom: 2 },
  catDesc: { fontFamily: F.sans, fontSize: 12, color: theme.textMuted },
  catUnchecked: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: theme.border },

  // Sticky footer
  stickyBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, backgroundColor: 'rgba(26,13,51,0.94)', borderTopWidth: 1, borderTopColor: 'rgba(239,228,242,0.06)' },

  // Summary
  summaryCard: {
    width: '100%', backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14, padding: 18, gap: 12,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.18)', marginBottom: 36,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryText: { fontFamily: F.sansMedium, fontSize: 14, color: theme.textSecondary, flex: 1 },

  // Buttons
  btn: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  btnDisabled: { opacity: 0.38 },
  btnGrad: { paddingVertical: 17, alignItems: 'center', borderRadius: 14 },
  btnText: { fontFamily: F.sansSemi, fontSize: 15, color: '#1A0D33' },
  addDeityBtn: {
    width: 48, height: 48, borderRadius: 12,
    backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center',
  },
});

// Three glowing pillar stars (Onboarding · pillars).
function PillarStars() {
  const dot = (c: string, extra: object) => (
    <View style={[{ position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: c, shadowColor: c, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } }, extra]} />
  );
  return (
    <View style={{ width: 80, height: 52, marginBottom: 14 }}>
      {dot('#E8A0AC', { left: 33, top: 2 })}
      {dot('#9FDDB9', { left: 6, top: 32 })}
      {dot('#D9C2E8', { left: 60, top: 32 })}
    </View>
  );
}
