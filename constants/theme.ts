// Grimoire - Witchcraft Practice Tracker
// Emotional: Q2 (Calm + Serious) with mystical warmth

import { Platform } from 'react-native';

export const theme = {
  // Primary - Moon Lavender
  primary: '#D9C2E8',
  primaryLight: '#EADCF2',
  primaryDark: '#B39BC8',

  // Accent - Soft Lavender
  accent: '#E3C98A',
  accentLight: '#F4E4BE',
  accentDark: '#CBB27A',

  // Backgrounds — Deep celestial purples
  background: '#1C0E3A',
  backgroundSecondary: '#231248',
  surface: 'rgba(239,228,242,0.07)',
  surfaceLight: 'rgba(239,228,242,0.05)',

  // Text — Blush & lavender
  textPrimary: '#F7EEF9',
  textSecondary: '#D6CAE3',
  textMuted: '#A898BE',

  // Semantic
  success: '#9FDDB9',
  error: '#E8A0AC',
  warning: '#E3C98A',

  // Borders
  border: 'rgba(239,228,242,0.10)',
  borderLight: 'rgba(239,228,242,0.16)',

  // Default category colors (fallback)
  categories: {
    money_work: '#5EBD8A',
    love_work: '#E85D6F',
    glamour_magick: '#C9A84C',
    protection_work: '#7C5CBF',
  } as Record<string, string>,

  // Spacing
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },

  // Border radius
  radius: {
    sm: 8,
    md: 14,
    lg: 20,
    xl: 24,
    full: 9999,
  },

  // Typography — unified scale (base 16, ratio ~1.2)
  // Serif: Georgia (iOS) / serif (Android) — for ritual names, intentions, journal notes
  // System: default — for UI labels, badges, controls
  fonts: {
    serif: 'CormorantGaramond_500Medium', // redesign: Cormorant Garamond everywhere the old serif was
    system: undefined as string | undefined,  // default system font
  },
  typography: {
    // Page-level
    pageTitle: { fontSize: 28, fontFamily: 'CormorantGaramond_500Medium' as const },            // e.g. "Rituals", "Journal"
    pageSubtitle: { fontSize: 13, fontFamily: 'Inter_500Medium' as const },         // e.g. date, entry count
    // Sections
    sectionHeader: { fontSize: 21, fontFamily: 'CormorantGaramond_500Medium' as const },        // e.g. "Recent Activity"
    sectionLabel: { fontSize: 10, fontFamily: 'Inter_600SemiBold' as const, textTransform: 'uppercase' as const, letterSpacing: 1.2 }, // e.g. "CORE PRACTICE"
    // Cards
    cardTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold' as const },            // card heading
    cardBody: { fontSize: 14, fontFamily: 'Inter_400Regular' as const, lineHeight: 20 }, // card description
    // Content
    body: { fontSize: 15, fontFamily: 'Inter_400Regular' as const, lineHeight: 22 }, // main readable text
    bodySmall: { fontSize: 13, fontFamily: 'Inter_400Regular' as const, lineHeight: 18 }, // secondary text
    // Emphasis
    heroData: { fontSize: 57, fontFamily: 'CormorantGaramond_500Medium' as const },             // large stat numbers
    dataLarge: { fontSize: 26, fontFamily: 'CormorantGaramond_500Medium' as const },            // stat ring values, summary counts
    dataMedium: { fontSize: 21, fontFamily: 'CormorantGaramond_500Medium' as const },           // medium stat values
    // UI controls
    button: { fontSize: 15, fontFamily: 'Inter_600SemiBold' as const },               // primary CTA text
    buttonSmall: { fontSize: 13, fontFamily: 'Inter_600SemiBold' as const },          // small buttons/links
    badge: { fontSize: 11, fontFamily: 'Inter_600SemiBold' as const },                // chips, tags, badges
    badgeSmall: { fontSize: 10, fontFamily: 'Inter_600SemiBold' as const },           // tiny status labels
    // Form
    formLabel: { fontSize: 12, fontFamily: 'Inter_600SemiBold' as const, textTransform: 'uppercase' as const, letterSpacing: 0.5 },
    formInput: { fontSize: 15, fontFamily: 'Inter_400Regular' as const },
    formHint: { fontSize: 12, fontFamily: 'Inter_400Regular' as const },
    // Navigation
    tabLabel: { fontSize: 13, fontFamily: 'Inter_600SemiBold' as const },
    headerTitle: { fontSize: 17, fontFamily: 'Inter_600SemiBold' as const },
    // Captions
    caption: { fontSize: 12, fontFamily: 'Inter_500Medium' as const },
    tiny: { fontSize: 10, fontFamily: 'Inter_600SemiBold' as const },
  },

  shadows: {
    card: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 4,
    },
    elevated: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 12,
      elevation: 8,
    },
  },
};

// Moon phase data
export const moonPhases = [
  { name: 'New Moon', icon: '🌑', energy: 'New beginnings, setting intentions' },
  { name: 'Waxing Crescent', icon: '🌒', energy: 'Growth, attraction, manifestation' },
  { name: 'First Quarter', icon: '🌓', energy: 'Action, determination, commitment' },
  { name: 'Waxing Gibbous', icon: '🌔', energy: 'Refinement, patience, trust' },
  { name: 'Full Moon', icon: '🌕', energy: 'Power, clarity, culmination' },
  { name: 'Waning Gibbous', icon: '🌖', energy: 'Gratitude, sharing, teaching' },
  { name: 'Last Quarter', icon: '🌗', energy: 'Release, forgiveness, letting go' },
  { name: 'Waning Crescent', icon: '🌘', energy: 'Rest, reflection, surrender' },
];

export function getCurrentMoonPhase(): typeof moonPhases[0] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  const c = Math.floor(365.25 * year);
  const e = Math.floor(30.6 * month);
  const jd = c + e + day - 694039.09;
  const phase = jd / 29.53058867;
  const phaseIndex = Math.round((phase - Math.floor(phase)) * 8) % 8;

  return moonPhases[phaseIndex];
}
