// Native push for The Circle (iOS/Android builds only; no-op on web).
// Token is stored on profiles.push_token; Postgres sends the pushes (see supabase/migration-push.sql).
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from './supabaseClient';

export async function registerCirclePush(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const Notifications = await import('expo-notifications');
    const Device = await import('expo-device');
    if (!Device.isDevice) return; // simulators cannot receive push

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false,
        shouldShowBanner: true, shouldShowList: true,
      }),
    });

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('circle', {
        name: 'The Circle', importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#E8C88A', vibrationPattern: [0, 120],
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;

    const projectId = (Constants.expoConfig?.extra as any)?.eas?.projectId || (Constants as any).easConfig?.projectId;
    const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;

    await supabase.from('profiles').update({ push_token: token, push_platform: Platform.OS }).eq('id', userId);
  } catch (e) {
    console.warn('[circlePush] registration skipped:', (e as Error).message);
  }
}

export async function clearCirclePush(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try { await supabase.from('profiles').update({ push_token: null }).eq('id', userId); } catch {}
}

/** Route to open when a notification is tapped. Data comes from the DB sender. */
export function routeForNotificationData(data: any): string | null {
  if (!data) return null;
  if (typeof data.url === 'string' && data.url.startsWith('/')) return data.url;
  return null;
}
