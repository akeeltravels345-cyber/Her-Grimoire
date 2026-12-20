import { Ritual } from './mockData';
import { nextFullMoon, nextNewMoon } from '../utils/moonPhase';

/**
 * Starter practice: three rituals every new account begins with, so the
 * dashboard is never empty on day one.
 *   1. Protection Candle, tonight
 *   2. Banishing Simmer Pot, on the next full moon
 *   3. New Moon Manifestation, on the next new moon
 * Moon dates come from the same astronomical instants every screen shows
 * (utils/moonPhase), pinned to 7pm on that local day.
 */

const eveningOf = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19, 0, 0).toISOString();

export function buildStarterRituals(availableCategoryIds: string[], now: Date = new Date()): Ritual[] {
  // Fall back gracefully if the user removed a pillar during onboarding.
  const cat = (preferred: string) =>
    availableCategoryIds.includes(preferred)
      ? preferred
      : availableCategoryIds.includes('general') ? 'general' : (availableCategoryIds[0] ?? 'general');

  const stamp = now.getTime();
  const createdAt = now.toISOString();
  const base = {
    deities: [] as string[],
    schedule: 'as_needed' as const,
    status: 'scheduled' as const,
    createdAt,
    timesPerformed: 0,
    journal: [],
  };

  return [
    {
      ...base,
      id: `starter_${stamp}_1`,
      name: 'Protection Candle',
      type: 'standing',
      categories: [cat('protection_work')],
      description: 'Ring a white candle with salt, light it, and name what you are guarding: your home, your body, your peace. Let it burn while you sit with it, then snuff it out.',
      intention: 'Guard my home and my energy',
      tangibleOutcome: '',
      ingredients: ['white candle', 'salt', 'rosemary'],
      scheduledDate: eveningOf(now),
    },
    {
      ...base,
      id: `starter_${stamp}_2`,
      name: 'Banishing Simmer Pot',
      type: 'working',
      categories: [cat('protection_work')],
      description: 'Simmer the ingredients on low under the full moon. As the steam rises, name what you are sending away. When it cools, pour the water out at your front door or down the drain.',
      intention: 'Clear out what no longer belongs',
      tangibleOutcome: '',
      ingredients: ['water', 'lemon slices', 'rosemary', 'bay leaves', 'black peppercorns', 'salt'],
      scheduledDate: eveningOf(nextFullMoon(now)),
    },
    {
      ...base,
      id: `starter_${stamp}_3`,
      name: 'New Moon Manifestation',
      type: 'working',
      categories: [cat('general')],
      description: 'On the new moon, write what you are calling in as if it has already arrived. Read it aloud by candlelight, fold the paper toward you, and keep it on your altar until the full moon.',
      intention: 'Plant what I am calling in this cycle',
      tangibleOutcome: '',
      ingredients: ['paper and pen', 'candle', 'bay leaf'],
      scheduledDate: eveningOf(nextNewMoon(now)),
    },
  ];
}
