import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { F } from './rd';
import { unreadCount, subscribeReminders } from '../services/reminders';

/** Bell that opens the notification inbox, with an unread badge. */
export default function NotificationBell({ style }: { style?: any }) {
  const router = useRouter();
  const [n, setN] = useState(0);
  const refresh = () => { unreadCount().then(setN).catch(() => {}); };
  useEffect(() => { refresh(); return subscribeReminders(refresh); }, []);
  useFocusEffect(React.useCallback(() => { refresh(); }, []));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={n > 0 ? `Notifications, ${n} unread` : 'Notifications'}
      onPress={() => router.push('/notifications' as any)}
      style={style}
    >
      <MaterialIcons name={n > 0 ? 'notifications' : 'notifications-none'} size={19} color="#CDBEDB" />
      {n > 0 ? (
        <View style={st.badge}><Text style={st.badgeText}>{n > 9 ? '9+' : n}</Text></View>
      ) : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  badge: { position: 'absolute', top: 4, right: 4, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#E3C98A', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#2A1750' },
  badgeText: { fontFamily: F.sansSemi, fontSize: 10, color: '#2A1750' },
});
