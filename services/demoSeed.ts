import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCycleWindow } from './lunarCycles';

/**
 * Demo practice seed, for showing Grimoire populated.
 *
 * Enabled with EXPO_PUBLIC_DEMO_SEED=true (see constants/featureFlags.ts).
 * Runs once, only when the app has no rituals of its own, and never touches
 * an existing practice. Dates are relative to "now" so the demo always looks
 * current: a ritual due today, one a few days overdue, a month of history,
 * and a release rite scheduled on the actual next full moon.
 */

const SEEDED_MARKER = 'grimoire_demo_seeded';
const DATA_VERSION_KEY = 'grimoire_data_version';
const DATA_VERSION = '4'; // must match AppContext CURRENT_DATA_VERSION so the seed survives first-load migration

const day = (offset: number, hour = 19) => {
  const t = new Date();
  t.setDate(t.getDate() + offset);
  t.setHours(hour, 0, 0, 0);
  return t.toISOString();
};

export async function maybeSeedDemoPractice(enabled: boolean): Promise<boolean> {
  if (!enabled) return false;
  try {
    const [marker, existing] = await Promise.all([
      AsyncStorage.getItem(SEEDED_MARKER),
      AsyncStorage.getItem('grimoire_rituals'),
    ]);
    if (marker) return false;
    const parsed = existing ? JSON.parse(existing) : [];
    if (Array.isArray(parsed) && parsed.length > 0) return false; // never overwrite a real practice

    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // The release rite lands on the real next full moon
    const w = getCycleWindow(now);
    const fullMoon = w.fullMoonAt > now ? w.fullMoonAt : getCycleWindow(new Date(w.nextNewMoonAt.getTime() + 86400000)).fullMoonAt;
    const fullMoonISO = new Date(fullMoon.getFullYear(), fullMoon.getMonth(), fullMoon.getDate(), 19, 0, 0).toISOString();

    const lib = (id: string, name: string, cat: string, intention: string, desc: string, ing: string[], sched: string, times: number) => ({
      id, name, type: 'working', categories: [cat], category: cat, deities: [], description: desc,
      intention, tangibleOutcome: '', ingredients: ing, schedule: sched, createdAt: day(-40), timesPerformed: times,
    });
    const J = (id: string, offset: number, notes: string, moods: string[], cosmic: string) =>
      ({ id, date: day(offset, 20), notes, moods, cosmicContext: cosmic });
    const R = (id: string, name: string, cat: string, ask: string, when: string, status: string, times: number, journal: any[], libId: string | undefined, intention: string) => ({
      id, name, type: 'working', categories: [cat], category: cat, deities: [], description: '',
      intention, tangibleOutcome: ask, schedule: 'weekly', scheduledDate: when, status,
      createdAt: day(-25), timesPerformed: times, journal, libraryId: libId,
      lastPerformed: journal.length ? journal[journal.length - 1].date : undefined,
    });

    const library = [
      lib('lib_honey', 'Honey Jar Sweetening', 'money_work', 'Sweeten the flow of money toward me', 'A slow sweetening jar tended weekly. Whisper the ask over the jar, light a tealight on top.', ['honey', 'bay leaf', 'cinnamon'], 'weekly', 7),
      lib('lib_road', 'Road Opener Candle', 'general', 'Clear the path ahead', 'Carve the road, dress with abre camino oil, burn over three nights.', ['orange candle', 'abre camino oil'], 'as_needed', 3),
      lib('lib_mirror', 'Mirror Self-Love Rite', 'love_work', 'Deepen love for myself first', 'Rose water on the mirror, speak to yourself by name at dawn.', ['rose water', 'pink candle'], 'weekly', 5),
      lib('lib_florida', 'Florida Water Cleanse', 'protection_work', 'Clear what clings', 'Wash the doorway and your hands; open the windows while it dries.', ['Florida water'], 'weekly', 9),
      lib('lib_glow', 'Glamour Glow Bath', 'glamour_magick', 'Be seen as I truly am', 'Milk bath with rose and orange peel before important days.', ['milk', 'rose petals', 'orange peel'], 'as_needed', 2),
      lib('lib_release', 'Full Moon Release', 'general', 'Let go of what is done', 'Write it, read it to the moon, burn it in the cauldron.', ['paper', 'cauldron'], 'moon_phase', 4),
    ];

    const rituals = [
      R('rt1', 'Honey Jar Sweetening', 'money_work', 'The invoice clears', day(-12), 'completed', 2,
        [J('j1', -12, 'Jar hummed tonight. Spoke the ask three times, flame tall and steady.', ['Aligned', 'Empowered'], 'Waning Gibbous · Day of Mercury · Venus hour')], 'lib_honey', 'Sweeten the flow of money toward me'),
      R('rt2', 'Florida Water Cleanse', 'protection_work', '', day(-9), 'completed', 3,
        [J('j2', -9, 'Washed the front door and both window sills. House feels lighter, bigger.', ['Renewed', 'Peaceful'], 'Waning Crescent · Day of Saturn · Moon hour')], 'lib_florida', 'Clear what clings'),
      R('rt3', 'Mirror Self-Love Rite', 'love_work', 'Meet someone who sees me', day(-6), 'completed', 2,
        [J('j3', -6, 'Hard to hold my own gaze at first. By the end I was smiling. Said my name like a spell.', ['Connected', 'Balanced'], 'Waning Crescent · Day of Mars · Sun hour')], 'lib_mirror', 'Deepen love for myself first'),
      R('rt4', 'New Moon Intentions', 'general', '', day(-5), 'completed', 1,
        [J('j4', -5, 'Dark moon. Wrote the asks fresh and set them under the candle.', ['Grounded', 'Inspired'], 'New Moon · Day of Jupiter · Jupiter hour')], undefined, 'Plant the month'),
      R('rt5', 'Honey Jar Sweetening', 'money_work', 'The invoice clears', day(-2), 'completed', 3,
        [J('j5', -2, 'Second tending. Added fresh cinnamon. Candle burned clean in one sitting.', ['Aligned'], 'Waxing Crescent · Day of Saturn · Venus hour')], 'lib_honey', 'Sweeten the flow of money toward me'),
      R('rt6', 'Road Opener Candle', 'general', 'The studio lease says yes', day(-3), 'overdue', 0, [], 'lib_road', 'Clear the path ahead'),
      R('rt7', 'Florida Water Cleanse', 'protection_work', '', day(0), 'scheduled', 0, [], 'lib_florida', 'Clear what clings'),
      R('rt8', 'Mirror Self-Love Rite', 'love_work', 'Meet someone who sees me', day(3), 'scheduled', 0, [], 'lib_mirror', 'Deepen love for myself first'),
      R('rt9', 'Honey Jar Sweetening', 'money_work', 'The invoice clears', day(5), 'scheduled', 0, [], 'lib_honey', 'Sweeten the flow of money toward me'),
      R('rt10', 'Full Moon Release', 'general', '', fullMoonISO, 'scheduled', 0, [], 'lib_release', 'Let go of what is done'),
      R('rt11', 'Glamour Glow Bath', 'glamour_magick', '', day(14), 'scheduled', 0, [], 'lib_glow', 'Be seen as I truly am'),
    ];

    const manifestations = [
      { id: 'mf1', ritualId: 'rt1', ritualName: 'Honey Jar Sweetening', intention: 'The invoice clears',
        categories: ['money_work'], deities: [], status: 'stirring', createdAt: day(-12),
        results: [
          { id: 's1', note: 'Client replied within the hour, apologetic about the delay', date: day(-8), type: 'sign', signType: 'synchronicity' },
          { id: 's2', note: 'Found $20 in an old coat pocket', date: day(-4), type: 'sign', signType: 'omen' },
        ] },
      { id: 'mf2', ritualId: 'rt3', ritualName: 'Mirror Self-Love Rite', intention: 'Meet someone who sees me',
        categories: ['love_work'], deities: [], status: 'brewing', createdAt: day(-6),
        results: [{ id: 's3', note: 'Dreamed of a door opening onto a garden', date: day(-3), type: 'sign', signType: 'dream' }] },
      { id: 'mf3', ritualId: 'rt6', ritualName: 'Road Opener Candle', intention: 'The studio lease says yes',
        categories: ['general'], deities: [], status: 'brewing', createdAt: day(-3), results: [] },
      { id: 'mf0', ritualId: 'rt_past', ritualName: 'Honey Jar Sweetening', intention: 'A new client signs',
        categories: ['money_work'], deities: [], status: 'spilled', createdAt: day(-39), cameToPassAt: day(-15), ritualDeleted: true,
        results: [{ id: 's0', note: 'Contract signed on the dark moon', date: day(-15), type: 'manifested' }] },
    ];

    const standalone = [
      { id: 'se1', date: day(-7, 8), title: 'Dream of the lighthouse',
        notes: 'Standing at the top of a lighthouse, sweeping the beam over black water. Someone said: you light it, you do not steer the ships.',
        moods: ['Amazed'], tags: ['dream'], type: 'dream' },
      { id: 'se2', date: day(-1, 22), title: 'On patience',
        notes: 'The jar work is teaching me the same thing the garden did. You do not dig up the seed to check if it is growing.',
        moods: ['Grounded', 'Peaceful'], tags: [], type: 'reflection' },
    ];

    const intention = {
      intention: 'Steady money and a home for my work',
      release: 'The fear that rest means falling behind',
      ritualIntention: 'Tend the jar weekly, cleanse on Saturdays',
      intentionSet: true, month: monthStr,
    };

    await Promise.all([
      AsyncStorage.setItem(DATA_VERSION_KEY, DATA_VERSION),
      AsyncStorage.setItem('grimoire_library', JSON.stringify(library)),
      AsyncStorage.setItem('grimoire_rituals', JSON.stringify(rituals)),
      AsyncStorage.setItem('grimoire_manifestations', JSON.stringify(manifestations)),
      AsyncStorage.setItem('grimoire_standalone_entries', JSON.stringify(standalone)),
      AsyncStorage.setItem('grimoire_monthly_intention', JSON.stringify(intention)),
      AsyncStorage.setItem('grimoire_monthly_intentions', JSON.stringify({ [monthStr]: intention })),
      AsyncStorage.setItem('grimoire_core_categories', JSON.stringify(['money_work', 'love_work', 'protection_work'])),
      AsyncStorage.setItem('grimoire_onboarded', 'true'),
      AsyncStorage.setItem(SEEDED_MARKER, new Date().toISOString()),
    ]);
    return true;
  } catch (e) {
    console.warn('[demoSeed] failed:', e);
    return false;
  }
}
