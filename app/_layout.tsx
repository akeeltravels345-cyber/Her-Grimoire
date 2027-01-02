import { Stack, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { AlertProvider } from '@/template';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../contexts/AppContext';
import { ToastProvider } from '../contexts/ToastContext';
import { ErrorBoundary } from '../components/ErrorBoundary';
import InstallPrompt from '../components/InstallPrompt';
import DemoBanner from '../components/DemoBanner';
import ReminderEngine from '../components/ReminderEngine';
import { useEffect, type ReactNode } from 'react';
import { useCircle } from '../services/communityStore';
import { Platform } from 'react-native';
import { routeForNotificationData } from '../services/circlePush';
import { CIRCLE_ENABLED } from '../constants/launch';
import { usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  CormorantGaramond_500Medium, CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold, CormorantGaramond_600SemiBold_Italic,
} from '@expo-google-fonts/cormorant-garamond';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import MoonLoader from '../components/rd/MoonLoader';
import { captureAttribution } from '../services/attribution';

// Read where she came from before any redirect drops the landing URL's query.
if (typeof window !== 'undefined') captureAttribution();

/** Boot the Circle auth/session globally so deep links hydrate without visiting the feed first. */
function CircleBoot() {
  const initAuth = useCircle(s => s.initAuth);
  useEffect(() => { initAuth(); }, []);
  return null;
}

/** Open the right screen when a notification is tapped (native only).
 *  Always mounted: ritual reminders route here whether or not the Circle is live. */
function NotificationTapRouter() {
  const router = useRouter();
  const { setViewingMonthDirect } = useApp();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    import('expo-notifications').then(Notifications => {
      const go = (resp: any) => {
        const url = routeForNotificationData(resp?.notification?.request?.content?.data);
        if (!url) return;
        // Circle routes stay closed pre-launch.
        if (!CIRCLE_ENABLED && (url.startsWith('/circle') || url.startsWith('/community'))) return;
        // The intention editor opens on the last-viewed month; a notification
        // tap always means the month it fired in.
        if (url === '/monthly-intention') {
          const now = new Date();
          setViewingMonthDirect(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
        }
        setTimeout(() => router.push(url as any), 300);
      };
      Notifications.getLastNotificationResponseAsync().then(r => { if (r) go(r); });
      sub = Notifications.addNotificationResponseReceivedListener(go);
    });
    return () => { sub?.remove(); };
  }, []);
  return null;
}

/** While the Circle is pre-launch, bounce any circle route back home. */
function CircleHiddenGate() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (CIRCLE_ENABLED) return;
    if (pathname.startsWith('/circle') || pathname.startsWith('/community')) {
      // Deferred a tick so the root navigator is mounted on a cold start.
      const t = setTimeout(() => {
        try { router.replace('/(tabs)'); } catch {}
      }, 80);
      return () => clearTimeout(t);
    }
  }, [pathname]);
  return null;
}

// Routes a signed-out first-time visitor may use without being bounced
// to onboarding: the auth screens and the legal pages linked from them.
const PUBLIC_ROUTES = ['/onboarding', '/sign-in', '/forgot-password', '/reset-password', '/privacy-policy', '/terms-of-service'];

/**
 * Redirects to onboarding on first launch. While storage is still hydrating,
 * or while the redirect is pending, the children are hidden behind the
 * branded loader so the signed-in dashboard never flashes for new visitors.
 */
function OnboardingGate({ children }: { children: ReactNode }) {
  const { isLoaded, isOnboarded } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const onPublicRoute = PUBLIC_ROUTES.some(p => pathname.startsWith(p));
  useEffect(() => {
    if (isLoaded && !isOnboarded && !onPublicRoute) {
      router.replace('/onboarding');
    }
  }, [isLoaded, isOnboarded, onPublicRoute]);
  if (!isLoaded) return <MoonLoader />;
  if (!isOnboarded && !onPublicRoute) return <MoonLoader />;
  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_500Medium, CormorantGaramond_500Medium_Italic,
    CormorantGaramond_600SemiBold, CormorantGaramond_600SemiBold_Italic,
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold,
  });
  // Loading A: the moon cycles while the fonts arrive. On a font error the
  // app still opens (falling back to system type) rather than hanging.
  if (!fontsLoaded && !fontError) return <MoonLoader />;

  return (
    <ErrorBoundary>
      <AlertProvider>
        <SafeAreaProvider>
          <AppProvider>
            <ToastProvider>
              <NotificationTapRouter />
              {CIRCLE_ENABLED ? <CircleBoot /> : <CircleHiddenGate />}
              {Platform.OS === 'web' ? (
                <Head>
                  <title>Grimoire · Your witchcraft practice, illuminated</title>
                </Head>
              ) : null}
              <InstallPrompt />
              <DemoBanner />
              <ReminderEngine />
              <OnboardingGate>
              <Stack screenOptions={{ headerShown: false, title: 'Grimoire · Your witchcraft practice, illuminated' }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
                <Stack.Screen name="ritual/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="add-ritual" options={{ presentation: 'modal' }} />
                <Stack.Screen name="log-ritual" options={{ presentation: 'card' }} />
                <Stack.Screen name="add-manifestation" options={{ presentation: 'modal' }} />
                <Stack.Screen name="manage-categories" options={{ presentation: 'modal' }} />
                <Stack.Screen name="manage-deities" options={{ presentation: 'modal' }} />
                <Stack.Screen name="profile" options={{ presentation: 'card' }} />
                <Stack.Screen name="add-library-ritual" options={{ presentation: 'modal' }} />
                <Stack.Screen name="add-to-practice" options={{ presentation: 'modal' }} />
                <Stack.Screen name="library-ritual/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="manifestation/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="journal-entry/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="write-journal" options={{ presentation: 'modal' }} />
                <Stack.Screen name="spell-research" options={{ presentation: 'card' }} />
                <Stack.Screen name="core-practice-settings" options={{ presentation: 'card' }} />
                <Stack.Screen name="monthly-intention" options={{ presentation: 'card' }} />
                <Stack.Screen name="alignment" options={{ presentation: 'card' }} />
                <Stack.Screen name="planting" options={{ presentation: 'modal' }} />
                <Stack.Screen name="harvest" options={{ presentation: 'modal' }} />
                <Stack.Screen name="recalibration" options={{ presentation: 'modal' }} />
                <Stack.Screen name="circle-post/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-profile/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-compose" options={{ presentation: 'modal' }} />
                <Stack.Screen name="circle-admin" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-notifications" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-search" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-topics" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-settings" options={{ presentation: 'card' }} />
                <Stack.Screen name="circle-edit-profile" options={{ presentation: 'modal' }} />
                <Stack.Screen name="circle-challenge/[id]" options={{ presentation: 'card' }} />
                <Stack.Screen name="month-review" options={{ presentation: 'card' }} />
                <Stack.Screen name="month-history" options={{ presentation: 'card' }} />
                <Stack.Screen name="deleted-rituals" options={{ presentation: 'card' }} />
                <Stack.Screen name="director" options={{ presentation: 'card' }} />
                <Stack.Screen name="privacy-policy" options={{ presentation: 'card' }} />
                <Stack.Screen name="terms-of-service" options={{ presentation: 'card' }} />
                <Stack.Screen name="support" options={{ presentation: 'card' }} />
                <Stack.Screen name="notifications" options={{ presentation: 'card' }} />
                <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
                <Stack.Screen name="forgot-password" options={{ presentation: 'card' }} />
                <Stack.Screen name="reset-password" options={{ presentation: 'card' }} />
              </Stack>
              </OnboardingGate>
            </ToastProvider>
          </AppProvider>
        </SafeAreaProvider>
      </AlertProvider>
    </ErrorBoundary>
  );
}
