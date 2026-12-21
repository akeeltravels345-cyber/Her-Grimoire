import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../constants/theme';
import { F } from './rd';
import { useToast } from '../contexts/ToastContext';
import { DEMO_SEED_ENABLED } from '../constants/featureFlags';
import {
  NotifSettings, DEFAULT_NOTIF_SETTINGS, PermState,
  loadNotifSettings, saveNotifSettings, getPermission, requestPermission,
  formatClock, localTimezoneLabel, markPastSlotsDelivered, unreadCount, subscribeReminders,
  MORNING_TIMES, EVENING_TIMES, JOURNAL_TIMES,
} from '../services/reminders';

const GOLD = '#E3C98A';
const TEXT = '#F4EEFF';
const SUB = '#CFC3E6'; // ~8:1 on the card surface
const LINE = 'rgba(255,255,255,0.09)';

/** Accessible switch: role, name, state, visible focus ring, and a text state. */
export function ToggleSwitch({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Pressable
      role="switch"
      aria-checked={value}
      aria-label={label}
      aria-disabled={!!disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      onPress={() => onChange(!value)}
      // Pressable activates on Enter only; a switch must also answer to Space.
      {...({ onKeyDown: (e: any) => { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); onChange(!value); } } } as any)}
      hitSlop={8}
      style={({ focused }: any) => [st.switchWrap, focused && st.focusRing]}
    >
      <Text style={[st.switchState, value && { color: GOLD }]}>{value ? 'On' : 'Off'}</Text>
      <View style={[st.track, value ? st.trackOn : st.trackOff]}>
        <View style={[st.knob, value ? st.knobOn : st.knobOff]} />
      </View>
    </Pressable>
  );
}

function TimeChips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const all = options.includes(value) ? options : [...options, value].sort();
  return (
    <View role="radiogroup" aria-label={label} style={st.chipRow}>
      {all.map(o => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            role="radio"
            aria-checked={on}
            aria-label={`${label} ${formatClock(o)}`}
            onPress={() => onChange(o)}
            {...({ onKeyDown: (e: any) => { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); onChange(o); } } } as any)}
            style={({ focused }: any) => [st.chip, on && st.chipOn, focused && st.focusRing]}
          >
            <Text style={[st.chipText, on && st.chipTextOn]}>{formatClock(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({ icon, title, desc, children }: { icon: string; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <View style={st.row}>
      <MaterialIcons name={icon as any} size={20} color={GOLD} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Text style={st.rowTitle}>{title}</Text>
        <Text style={st.rowDesc}>{desc}</Text>
      </View>
      {children}
    </View>
  );
}

export default function NotificationSettings() {
  const router = useRouter();
  const { showToast } = useToast();
  const [s, setS] = useState<NotifSettings>(DEFAULT_NOTIF_SETTINGS);
  const [perm, setPerm] = useState<PermState>('default');
  const [unread, setUnread] = useState(0);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const [settings, p, n] = await Promise.all([loadNotifSettings(), getPermission(), unreadCount()]);
    setS(settings); setPerm(p); setUnread(n); setReady(true);
  }, []);
  useEffect(() => { refresh(); return subscribeReminders(() => { unreadCount().then(setUnread).catch(() => {}); }); }, [refresh]);
  // Permission can change in browser settings while this screen is open.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onVisible = () => { if (document.visibilityState === 'visible') getPermission().then(setPerm).catch(() => {}); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const granted = perm === 'granted';
  // What is really happening, not what was once asked for.
  const ritualOn = s.ritualReminders && granted;
  const moonOn = s.moonAlerts && granted;
  const journalOn = s.journalPrompts && granted;

  const save = async (next: NotifSettings) => { setS(next); await saveNotifSettings(next); };
  const say = (msg: string, type: 'success' | 'info' | 'warning' = 'success') => showToast(msg, type, { duration: 5000 });

  /** Returns true when alerts may be sent. Asks only because the user tapped. */
  const ensurePermission = async (): Promise<boolean> => {
    if (DEMO_SEED_ENABLED) {
      say('This is the demo\nSample data only. Create your account to get real reminders.', 'info');
      return false;
    }
    let p = await getPermission();
    if (p === 'default') p = await requestPermission();
    setPerm(p);
    if (p === 'granted') return true;
    if (p === 'denied') say('Notifications are blocked\nThis stays off for now. Follow the steps below to allow them.', 'warning');
    else if (p === 'unsupported') say('Notifications are not available here\nSee the note below for what to do.', 'warning');
    else say('Permission was not granted\nThis stays off. Switch it on again when you are ready.', 'info');
    return false;
  };

  const toggle = async (key: 'ritualReminders' | 'moonAlerts' | 'journalPrompts', v: boolean, onMsg: string, offMsg: string) => {
    if (v) {
      if (!(await ensurePermission())) return;
      await save({ ...s, [key]: true });
      await markPastSlotsDelivered(); // do not replay reminders whose time already passed today
      say(onMsg);
    } else {
      await save({ ...s, [key]: false });
      say(offMsg, 'info');
    }
  };

  const tz = localTimezoneLabel();
  const leadSummary = [s.threeDay ? '3 days before' : null, s.oneDay ? 'the day before' : null, 'on the day'].filter(Boolean).join(', ');

  if (!ready) return <View style={[st.card, { height: 84 }]} />;

  return (
    <View>
      {DEMO_SEED_ENABLED ? (
        <View style={st.notice}>
          <MaterialIcons name="visibility" size={16} color={GOLD} />
          <Text style={st.noticeText}>Demo: nothing is sent from the sample practice. Inbox items here are labeled samples.</Text>
        </View>
      ) : null}

      <View style={st.card}>
        <Pressable style={({ focused }: any) => [st.row, focused && st.focusRing]} onPress={() => router.push('/notifications' as any)} role="link" aria-label={`Notification inbox, ${unread} unread`}>
          <MaterialIcons name="notifications-none" size={20} color={GOLD} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={st.rowTitle}>Inbox</Text>
            <Text style={st.rowDesc}>{unread > 0 ? `${unread} unread. Missed reminders wait here.` : 'Past reminders, including any you missed.'}</Text>
          </View>
          {unread > 0 ? <View style={st.badge}><Text style={st.badgeText}>{unread}</Text></View> : null}
          <MaterialIcons name="chevron-right" size={22} color={SUB} />
        </Pressable>
      </View>

      <View style={[st.card, { marginTop: 12 }]}>
        <Row icon="event-available" title="Ritual reminders" desc="Grimoire can remind you 3 days before and on the day of each ritual.">
          <ToggleSwitch
            label="Ritual reminders"
            value={ritualOn}
            onChange={v => toggle('ritualReminders', v,
              `Ritual reminders are on\nYou will hear from Grimoire ${leadSummary} of each scheduled ritual.`,
              'Ritual reminders are off\nReminders already scheduled are cancelled. Your rituals stay on your calendar.')}
          />
        </Row>

        {!granted && perm === 'default' && !DEMO_SEED_ENABLED ? (
          <Text style={st.hint}>Off until you switch it on. Your browser or phone will ask for permission at that moment, not before.</Text>
        ) : null}

        {perm === 'denied' ? (
          <View style={st.blocked} accessibilityLiveRegion="polite">
            <Text style={st.blockedTitle}>Notifications are blocked for Grimoire</Text>
            {Platform.OS === 'web' ? (
              <Text style={st.blockedText}>
                {'1. Click the lock or settings icon beside the address bar.\n2. Open Site settings and set Notifications to Allow.\n3. Reload this page, then switch reminders on.'}
              </Text>
            ) : (
              <Text style={st.blockedText}>{'1. Open your phone Settings.\n2. Find Grimoire and allow Notifications.\n3. Come back here and switch reminders on.'}</Text>
            )}
          </View>
        ) : null}

        {perm === 'unsupported' ? (
          <View style={st.blocked} accessibilityLiveRegion="polite">
            <Text style={st.blockedTitle}>This browser cannot show notifications</Text>
            <Text style={st.blockedText}>On iPhone or iPad, add Grimoire to your Home Screen (Share, then Add to Home Screen) and open it from there. On a computer, try a current version of Chrome, Edge, Firefox or Safari.</Text>
          </View>
        ) : null}

        {ritualOn ? (
          <>
            <View style={st.divider} />
            <Row icon="looks-3" title="3 days before" desc={`At ${formatClock(s.morningTime)}, so you can gather what you need.`}>
              <ToggleSwitch label="Reminder 3 days before" value={s.threeDay} onChange={v => { save({ ...s, threeDay: v }); say(v ? 'You will be reminded 3 days before each ritual.' : 'The 3 day reminder is off.', v ? 'success' : 'info'); }} />
            </Row>
            <View style={st.divider} />
            <Row icon="looks-one" title="The day before" desc={`At ${formatClock(s.morningTime)}.`}>
              <ToggleSwitch label="Reminder the day before" value={s.oneDay} onChange={v => { save({ ...s, oneDay: v }); say(v ? 'You will be reminded the day before each ritual.' : 'The day before reminder is off.', v ? 'success' : 'info'); }} />
            </Row>
            <View style={st.divider} />
            <Row icon="wb-sunny" title="Morning of the ritual" desc={`At ${formatClock(s.morningTime)}. One reminder naming every ritual scheduled that day.`}>
              <ToggleSwitch label="Morning reminder on the day" value={s.morningOn} onChange={v => { save({ ...s, morningOn: v }); say(v ? `Morning reminders are on, at ${formatClock(s.morningTime)}.` : 'Morning reminders are off.', v ? 'success' : 'info'); }} />
            </Row>
            <Text style={st.chipLabel}>MORNING TIME</Text>
            <TimeChips label="Morning reminder time" options={MORNING_TIMES} value={s.morningTime} onChange={v => { save({ ...s, morningTime: v }); say(`Morning reminders will arrive at ${formatClock(v)}.`); }} />
            <View style={st.divider} />
            <Row icon="nights-stay" title="Last reminder in the evening" desc={`At ${formatClock(s.eveningTime)}, only for rituals you have not marked completed. Nothing after that.`}>
              <ToggleSwitch label="Evening last reminder on the day" value={s.eveningOn} onChange={v => { save({ ...s, eveningOn: v }); say(v ? `The evening last reminder is on, at ${formatClock(s.eveningTime)}.` : 'The evening last reminder is off.', v ? 'success' : 'info'); }} />
            </Row>
            <Text style={st.chipLabel}>EVENING TIME</Text>
            <TimeChips label="Evening reminder time" options={EVENING_TIMES} value={s.eveningTime} onChange={v => { save({ ...s, eveningTime: v }); say(`The last reminder will arrive at ${formatClock(v)}.`); }} />
            <View style={{ height: 14 }} />
          </>
        ) : null}
      </View>

      <View style={[st.card, { marginTop: 12 }]}>
        <Row icon="brightness-2" title="Moon phase alerts" desc={`Full and new moon, at ${formatClock(s.morningTime)} on the day each one happens.`}>
          <ToggleSwitch
            label="Moon phase alerts"
            value={moonOn}
            onChange={v => toggle('moonAlerts', v, 'Moon phase alerts are on\nYou will hear on the day of each full and new moon.', 'Moon phase alerts are off\nNo more moon alerts will be sent.')}
          />
        </Row>
        <View style={st.divider} />
        <Row icon="edit-note" title="Journal prompts" desc={`Tonight's Whisper, a question for your journal, at ${formatClock(s.journalTime)}.`}>
          <ToggleSwitch
            label="Journal prompts"
            value={journalOn}
            onChange={v => toggle('journalPrompts', v, `Journal prompts are on\nTonight's Whisper arrives each evening at ${formatClock(s.journalTime)}.`, 'Journal prompts are off\nNo more prompts will be sent.')}
          />
        </Row>
        {journalOn ? (
          <>
            <Text style={st.chipLabel}>PROMPT TIME</Text>
            <TimeChips label="Journal prompt time" options={JOURNAL_TIMES} value={s.journalTime} onChange={v => { save({ ...s, journalTime: v }); say(`Journal prompts will arrive at ${formatClock(v)}.`); }} />
            <View style={{ height: 14 }} />
          </>
        ) : null}
      </View>

      <Text style={st.footnote}>
        {`All times are your local time (${tz}) and move with you if you travel.`}
        {Platform.OS === 'web' ? ' On the web, alerts arrive while Grimoire is open in a browser tab or installed app. Anything you miss waits in your inbox.' : ''}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: theme.surface, borderRadius: theme.radius.lg, overflow: 'hidden', ...theme.shadows.card },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 15 },
  rowTitle: { fontFamily: F.sansSemi, fontSize: 15, color: TEXT },
  rowDesc: { fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: SUB, marginTop: 3 },
  divider: { height: 1, backgroundColor: LINE, marginHorizontal: 16 },
  hint: { fontFamily: F.sans, fontSize: 12.5, lineHeight: 18, color: SUB, paddingHorizontal: 16, paddingBottom: 14, marginTop: -4 },

  switchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingHorizontal: 4, borderRadius: 16 },
  switchState: { fontFamily: F.sansSemi, fontSize: 12, color: SUB, width: 22, textAlign: 'right' },
  track: { width: 46, height: 26, borderRadius: 13, borderWidth: 1.5, justifyContent: 'center' },
  trackOff: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: '#A99BC6' },
  trackOn: { backgroundColor: GOLD, borderColor: GOLD },
  knob: { width: 18, height: 18, borderRadius: 9, position: 'absolute' },
  knobOff: { left: 3, backgroundColor: '#C9BCE0' },
  knobOn: { right: 3, backgroundColor: '#2A1750' },
  focusRing: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: GOLD, outlineOffset: 2 } as any,

  chipLabel: { fontFamily: F.sansMedium, fontSize: 10, letterSpacing: 1.4, color: SUB, paddingHorizontal: 16, marginTop: 2, marginBottom: 8, marginLeft: 32 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginLeft: 32, marginBottom: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.04)' },
  chipOn: { backgroundColor: GOLD, borderColor: GOLD },
  chipText: { fontFamily: F.sansMedium, fontSize: 12.5, color: TEXT },
  chipTextOn: { color: '#2A1750', fontFamily: F.sansSemi },

  blocked: { marginHorizontal: 16, marginBottom: 14, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(240,160,160,0.5)', backgroundColor: 'rgba(240,120,120,0.08)' },
  blockedTitle: { fontFamily: F.sansSemi, fontSize: 13, color: '#FFD3D3', marginBottom: 6 },
  blockedText: { fontFamily: F.sans, fontSize: 12.5, lineHeight: 19, color: TEXT },

  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(227,201,138,0.4)', backgroundColor: 'rgba(227,201,138,0.08)', marginBottom: 12 },
  noticeText: { flex: 1, fontFamily: F.sans, fontSize: 12.5, lineHeight: 18, color: TEXT },

  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  badgeText: { fontFamily: F.sansSemi, fontSize: 11, color: '#2A1750' },

  footnote: { fontFamily: F.sans, fontSize: 12, lineHeight: 18, color: SUB, marginTop: 10, paddingHorizontal: 4 },
});
