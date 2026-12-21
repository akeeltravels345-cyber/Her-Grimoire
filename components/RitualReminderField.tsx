import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { F } from './rd';
import {
  Lead, NotifSettings, DEFAULT_NOTIF_SETTINGS, loadNotifSettings, getPermission,
  subscribeReminders, describeRitualReminders, leadsFor,
} from '../services/reminders';

const GOLD = '#E3C98A';
const TEXT = '#F4EEFF';
const SUB = '#CFC3E6';

const LEADS: { id: Lead; label: string }[] = [
  { id: '3d', label: '3 days before' },
  { id: '1d', label: '1 day before' },
  { id: 'dayof', label: 'On the day' },
];

/**
 * Per-ritual reminder choice. `value` undefined follows the global setting in
 * Profile; an array is this ritual's own set of lead times ([] means none).
 * Shows exactly when each reminder will fire, in local time.
 */
export default function RitualReminderField({ value, onChange, scheduledDate, status }: {
  value: Lead[] | undefined;
  onChange: (v: Lead[] | undefined) => void;
  scheduledDate?: string;
  status?: string;
}) {
  const router = useRouter();
  const [s, setS] = useState<NotifSettings>(DEFAULT_NOTIF_SETTINGS);
  const [granted, setGranted] = useState(false);
  const load = useCallback(() => {
    loadNotifSettings().then(setS).catch(() => {});
    getPermission().then(p => setGranted(p === 'granted')).catch(() => {});
  }, []);
  useEffect(() => { load(); return subscribeReminders(load); }, [load]);
  // Coming back from Profile after switching reminders on: show the new state.
  useFocusEffect(load);

  const isDefault = value === undefined;
  const active = leadsFor({ reminderLeads: value }, s);
  const on = s.ritualReminders && granted;

  const toggleLead = (id: Lead) => {
    const base = isDefault ? active : value!;
    const next = base.includes(id) ? base.filter(l => l !== id) : [...base, id];
    onChange(LEADS.map(l => l.id).filter(l => next.includes(l)));
  };

  const lines = on && status !== 'completed' && status !== 'dismissed'
    ? describeRitualReminders({ scheduledDate, reminderLeads: value, status: (status as any) || 'scheduled' }, s)
    : [];
  const upcoming = lines; // already formatted in local time

  const chip = (key: string, label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      role="checkbox"
      aria-checked={selected}
      aria-label={`Reminder: ${label}`}
      onPress={onPress}
      {...({ onKeyDown: (e: any) => { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); onPress(); } } } as any)}
      style={({ focused }: any) => [st.chip, selected && st.chipOn, focused && st.focus]}
    >
      <Text style={[st.chipText, selected && st.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <View>
      <View style={st.row}>
        {chip('default', 'Default', isDefault, () => onChange(undefined))}
        {LEADS.map(l => chip(l.id, l.label, !isDefault && value!.includes(l.id), () => toggleLead(l.id)))}
        {chip('none', 'None', !isDefault && value!.length === 0, () => onChange([]))}
      </View>

      {!on ? (
        <Pressable onPress={() => router.push('/profile' as any)} style={st.offRow} accessibilityRole="link">
          <MaterialIcons name="notifications-off" size={15} color={SUB} />
          <Text style={st.offText}>Ritual reminders are off, so nothing will be sent. Turn them on in Profile, under Notifications.</Text>
        </Pressable>
      ) : !scheduledDate ? (
        <Text style={st.note}>Pick a date to see when you will be reminded.</Text>
      ) : upcoming.length === 0 ? (
        <Text style={st.note}>{status === 'completed' ? 'This ritual is completed, so no reminders are sent.' : (!isDefault && value!.length === 0) ? 'No reminders for this ritual.' : 'No reminders left to send for this date.'}</Text>
      ) : (
        <View style={st.list}>
          <Text style={st.listCap}>{isDefault ? 'YOU WILL BE REMINDED (YOUR DEFAULT)' : 'YOU WILL BE REMINDED'}</Text>
          {upcoming.map(line => (
            <View key={line} style={st.line}>
              <MaterialIcons name="notifications-none" size={14} color={GOLD} style={{ marginTop: 2 }} />
              <Text style={st.lineText}>{line}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.04)' },
  chipOn: { backgroundColor: GOLD, borderColor: GOLD },
  chipText: { fontFamily: F.sansMedium, fontSize: 12.5, color: TEXT },
  chipTextOn: { color: '#2A1750', fontFamily: F.sansSemi },
  focus: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: GOLD, outlineOffset: 2 } as any,
  offRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 10 },
  offText: { flex: 1, fontFamily: F.sans, fontSize: 12.5, lineHeight: 18, color: SUB, textDecorationLine: 'underline' },
  note: { fontFamily: F.sans, fontSize: 12.5, lineHeight: 18, color: SUB, marginTop: 10 },
  list: { marginTop: 12, gap: 6 },
  listCap: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.4, color: SUB },
  line: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' },
  lineText: { flex: 1, fontFamily: F.sans, fontSize: 13, lineHeight: 19, color: TEXT },
});
