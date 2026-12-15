import { Stack, useRouter, usePathname } from 'expo-router';
import { AlertProvider } from '@/template';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../contexts/AppContext';
import { ToastProvider } from '../contexts/ToastContext';
import { ErrorBoundary } from '../components/ErrorBoundary';
import InstallPrompt from '../components/InstallPrompt';
import { useEffect } from 'react';
import { CIRCLE_ONLY, GRIMOIRE_STANDALONE, isAllowedInCircleOnly, isCircleRoute } from '../constants/launch';
import { useCircle } from '../services/communityStore';
import { Platform } from 'react-native';
import { routeForNotificationData } from '../services/circlePush';

/** Boot the Circle auth/session globally so deep links hydrate without visiting the feed first. */
function CircleBoot() {
  const initAuth = useCircle(s => s.initAuth);
  const router = useRouter();
  useEffect(() => { initAuth(); }, []);
  // Open the right screen when a push notification is tapped (native only).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    import('expo-notifications').then(Notifications => {
      const go = (resp: any) => {
        const url = routeForNotificationData(resp?.notification?.request?.content?.data);
        if (url) setTimeout(() => router.push(url as any), 300);
      };
      Notifications.getLastNotificationResponseAsync().then(r => { if (r) go(r); });
      sub = Notifications.addNotificationResponseReceivedListener(go);
    });
    return () => { sub?.remove(); };
  }, []);
  return null;
}

/** Redirects to onboarding on first launch, after data has loaded. */
function OnboardingGate() {
  const { isLoaded, isOnboarded } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (CIRCLE_ONLY) return; // Circle launch has its own arrival; no practice onboarding
    if (isLoaded && !isOnboarded) {
      router.replace('/onboarding');
    }
  }, [isLoaded, isOnboarded]);
  return null;
}

/**
 * Circle-only launch gate: while the practice app is still a secret, every
 * route outside the community redirects to the Circle, including direct URLs.
 * Single point of control — flip CIRCLE_ONLY in constants/launch.ts to reveal.
 */
/** Standalone Grimoire: circle routes bounce home. */
function GrimoireOnlyGate() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!GRIMOIRE_STANDALONE) return;
    const realPath = typeof window !== 'undefined' && window.location?.pathname ? window.location.pathname : pathname;
    if (!isCircleRoute(realPath) && !isCircleRoute(pathname)) return;
    const timer = setInterval(() => {
      try {
        router.replace('/(tabs)' as any);
        clearInterval(timer);
      } catch {
        // navigator not mounted yet; retry next tick
      }
    }, 50);
    return () => clearInterval(timer);
  }, [pathname]);
  return null;
}

function CircleOnlyGate() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!CIRCLE_ONLY) return;
    // On web the router's pathname can read "/" for a tick before the deep link
    // resolves; the address bar is the truth.
    const realPath = typeof window !== 'undefined' && window.location?.pathname ? window.location.pathname : pathname;
    if (isAllowedInCircleOnly(realPath) || isAllowedInCircleOnly(pathname)) return;
    // The navigator may not be mounted on the very first tick; retry quietly
    // until the redirect lands.
    const timer = setInterval(() => {
      try {
        router.replace('/(tabs)/community' as any);
        clearInterval(timer);
      } catch {
        // not mounted yet; next tick will retry
      }
    }, 50);
    return () => clearInterval(timer);
  }, [pathname]);
  return null;
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <AlertProvider>
        <SafeAreaProvider>
          <AppProvider>
            <ToastProvider>
              <OnboardingGate />
              <CircleOnlyGate />
              <GrimoireOnlyGate />
              {!GRIMOIRE_STANDALONE ? <CircleBoot /> : null}
              {GRIMOIRE_STANDALONE ? <InstallPrompt /> : null}
              <Stack screenOptions={{ headerShown: false }}>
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
                <Stack.Screen name="privacy-policy" options={{ presentation: 'card' }} />
              </Stack>
            </ToastProvider>
          </AppProvider>
        </SafeAreaProvider>
      </AlertProvider>
    </ErrorBoundary>
  );
}
