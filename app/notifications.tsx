import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import GradientScreen from '../components/GradientScreen';
import { F } from '../components/rd';
import { DEMO_SEED_ENABLED } from '../constants/featureFlags';
import {
  InboxItem, SlotKind, getInbox, markInboxRead, subscribeReminders,
  loadNotifSettings, getPermission, formatDayAndClock,
} from '../services/reminders';

const GOLD = '#E3C98A';
const SUB = '#CFC3E6';

const ICON: Record<SlotKind, string> = {
  morning: 'wb-sunny',
  evening: 'nights-stay',
  advance: 'event',
  moon: 'brightness-2',
  whisper: 'edit-note',
};

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [anyOn, setAnyOn] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const [list, s, perm] = await Promise.all([getInbox(), loadNotifSettings(), getPermission()]);
    setItems(list);
    setAnyOn(perm === 'granted' && (s.ritualReminders || s.moonAlerts || s.journalPrompts));
    setLoaded(true);
  }, []);
  useEffect(() => { refresh(); return subscribeReminders(() => { refresh(); }); }, [refresh]);

  const unread = items.filter(i => !i.read).length;

  const open = async (item: InboxItem) => {
    await markInboxRead(item.id);
    if (item.url) router.push(item.url as any);
  };

  return (
    <GradientScreen>
      <View style={st.header}>
        <Pressable onPress={() => router.back()} style={st.headerBtn} accessibilityRole="button" accessibilityLabel="Back">
          <MaterialIcons name="chevron-left" size={22} color={theme.textPrimary} />
        </Pressable>
        <Text style={st.headerTitle}>Notifications</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}>
        <View style={st.titleRow}>
          <Text style={st.title}>Inbox</Text>
          {unread > 0 ? (
            <Pressable onPress={() => markInboxRead()} accessibilityRole="button" style={st.markAll}>
              <MaterialIcons name="done-all" size={15} color={GOLD} />
              <Text style={st.markAllText}>Mark all read</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={st.sub}>
          {DEMO_SEED_ENABLED
            ? 'These are sample reminders from the demo practice. Nothing here was really sent.'
            : 'Every reminder Grimoire sends lands here, so nothing is lost if you miss the alert.'}
        </Text>

        {loaded && items.length === 0 ? (
          <View style={st.empty}>
            <MaterialIcons name="notifications-none" size={34} color={GOLD} />
            <Text style={st.emptyTitle}>Nothing here yet</Text>
            <Text style={st.emptyText}>
              {anyOn
                ? 'Reminders will appear here as they arrive: 3 days before a ritual, on the morning of, and a last reminder in the evening if it is still open.'
                : 'Reminders are off. Switch them on in Profile, under Notifications, and they will appear here as they arrive.'}
            </Text>
            <Pressable style={st.cta} onPress={() => router.push('/profile' as any)} accessibilityRole="button">
              <Text style={st.ctaText}>{anyOn ? 'Reminder settings' : 'Turn on reminders'}</Text>
            </Pressable>
          </View>
        ) : null}

        {items.map(item => (
          <Pressable
            key={item.id}
            onPress={() => open(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.sample ? 'Sample. ' : ''}${item.title}. ${item.body}. ${formatDayAndClock(new Date(item.at))}`}
            style={[st.item, !item.read && st.itemUnread]}
          >
            <View style={st.itemIcon}><MaterialIcons name={ICON[item.kind] as any} size={18} color={GOLD} /></View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={st.itemWhen}>{formatDayAndClock(new Date(item.at))}</Text>
                {item.sample ? <View style={st.sample}><Text style={st.sampleText}>SAMPLE</Text></View> : null}
              </View>
              <Text style={st.itemTitle}>{item.title}</Text>
              {item.body ? <Text style={st.itemBody}>{item.body}</Text> : null}
            </View>
            {!item.read ? <View style={st.dot} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </GradientScreen>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border },
  headerBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(239,228,242,0.10)', backgroundColor: 'rgba(239,228,242,0.04)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: F.sansMedium, fontSize: 12, letterSpacing: 2.2, color: '#B8ABCF', textTransform: 'uppercase' as const },

  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 20 },
  title: { fontFamily: F.display, fontSize: 28, color: theme.textPrimary },
  markAll: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 4 },
  markAllText: { fontFamily: F.sansMedium, fontSize: 13, color: GOLD },
  sub: { fontFamily: F.sans, fontSize: 14, lineHeight: 21, color: SUB, marginTop: 6, marginBottom: 18 },

  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(255,255,255,0.03)' },
  emptyTitle: { fontFamily: F.display, fontSize: 22, color: theme.textPrimary, marginTop: 10 },
  emptyText: { fontFamily: F.sans, fontSize: 14, lineHeight: 21, color: SUB, textAlign: 'center', marginTop: 8 },
  cta: { marginTop: 18, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22, backgroundColor: '#D9C2E8' },
  ctaText: { fontFamily: F.sansSemi, fontSize: 14, color: '#2A1750' },

  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', backgroundColor: 'rgba(255,255,255,0.03)', marginBottom: 10 },
  itemUnread: { borderColor: 'rgba(227,201,138,0.45)', backgroundColor: 'rgba(227,201,138,0.07)' },
  itemIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(227,201,138,0.12)', alignItems: 'center', justifyContent: 'center' },
  itemWhen: { fontFamily: F.sansMedium, fontSize: 11.5, letterSpacing: 0.3, color: SUB },
  itemTitle: { fontFamily: F.sansSemi, fontSize: 15, color: theme.textPrimary, marginTop: 3 },
  itemBody: { fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: SUB, marginTop: 2 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: GOLD, marginTop: 6 },
  sample: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, borderWidth: 1, borderColor: GOLD },
  sampleText: { fontFamily: F.sansSemi, fontSize: 9, letterSpacing: 1, color: GOLD },
});
