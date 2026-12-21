import { getMoonIllumination } from './moonPhase';

/** A question for tonight, by the moon's phase. Shared by the Journal's
 *  "Tonight's Whisper" card, the editor it opens, and the journal-prompt
 *  notification, so all three always show the same question. */
export const WHISPERS = [
  'What would you plant if nothing could stop it growing?',
  'What small thing is already reaching toward the light?',
  'Where do you need to choose, and choose today?',
  'What is the waxing moon asking you to notice?',
  'What is fully in bloom in your life right now?',
  'What are you grateful the season gave you?',
  'What are you ready to set down?',
  'What does rest look like for you tonight?',
];

export function whisperPhaseIndex(d: Date): number {
  const { fraction: frac, waxing } = getMoonIllumination(d) as any;
  if (frac <= 0.03) return 0;
  if (frac >= 0.97) return 4;
  if (waxing) return frac < 0.4 ? 1 : frac < 0.6 ? 2 : 3;
  return frac > 0.6 ? 5 : frac > 0.4 ? 6 : 7;
}

export function tonightsWhisper(d: Date = new Date()): string {
  return WHISPERS[whisperPhaseIndex(d)];
}
