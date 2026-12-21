import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../contexts/AppContext';
import { useToast } from '../contexts/ToastContext';
import { DEMO_SEED_ENABLED } from '../constants/featureFlags';
import { deliverDueReminders, seedSampleInbox, subscribeReminders } from '../services/reminders';

/**
 * Web reminder delivery. While Grimoire is open, checks every half minute
 * (and whenever the tab regains focus) for reminder slots that are due, builds
 * their content from the live ritual list, files them in the inbox, and shows
 * a system alert when permission is granted.
 *
 * The demo build never delivers anything real: it only seeds a few inbox
 * items that are labeled as samples.
 */
export default function ReminderEngine() {
  const router = useRouter();
  const { rituals, isLoaded, isOnboarded } = useApp();
  const { showToast } = useToast();
  const ritualsRef = useRef(rituals);
  ritualsRef.current = rituals;

  useEffect(() => {
    if (!isLoaded || !isOnboarded) return;
    if (DEMO_SEED_ENABLED) { seedSampleInbox().catch(() => {}); return; }
    if (Platform.OS !== 'web') return; // native builds use the OS scheduler

    const tick = () => {
      deliverDueReminders(ritualsRef.current, url => router.push(url as any))
        .then(sent => {
          // In-app confirmation too, in case the system alert is hidden.
          if (sent.length && typeof document !== 'undefined' && document.visibilityState === 'visible') {
            showToast(sent[sent.length - 1].title, 'info', { icon: 'notifications-active' });
          }
        })
        .catch(() => {});
    };
    tick();
    const timer = setInterval(tick, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    const unsub = subscribeReminders(tick); // settings changed
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); unsub(); };
  }, [isLoaded, isOnboarded]);

  return null;
}
