export type SignType = 'dream' | 'omen' | 'encounter' | 'symbol' | 'number' | 'synchronicity';

// ── Lunar cycle model (see docs/LUNAR-CYCLE-spec.md) ──

export type EssencePolarity = 'invite' | 'change' | 'release';

/**
 * The Essence: the qualitative theme of a cycle ("Abundance", "Peace in my home").
 * One at a time; carried or replaced at each New Moon planting. Never "comes to
 * pass" — the tangible asks live on working rituals (ManifestationRecord).
 */
export interface Essence {
  id: string;
  title: string;
  polarity: EssencePolarity;
  createdAt: string;
  carriedCycles: number;   // how many cycles this essence has been carried through
  endedAt?: string;        // set when replaced by a new essence
}

/** A sign that belongs to a cycle rather than a specific ask ("I'm not sure yet"). */
export interface CycleSign {
  id: string;
  noticedAt: string;
  text: string;
  signType?: SignType;
  cosmicStamp?: string;    // same format as JournalEntry.cosmicContext
  imageUrl?: string;
}

/**
 * One lunation, keyed by the ISO date of its new moon. Replaces calendar-month
 * keying everywhere the engine is concerned; calendar dates stay in the UI.
 */
export interface Cycle {
  id: string;              // YYYY-MM-DD of the new moon (from lunarCycles.toCycleId)
  newMoonAt: string;
  fullMoonAt: string;
  nextNewMoonAt: string;
  essenceId?: string;
  plannedRitualIds: string[];  // the Cycle Plan: rituals chosen at planting
  signs: CycleSign[];          // free-floating signs filed to the cycle
  harvestDoneAt?: string;      // Full Moon ceremony completed (missing = folds into recalibration)
  reflection?: string;         // one line captured at recalibration
  closedAt?: string;           // recalibration completed; streak = consecutive closed cycles
  seasonGate?: string;         // e.g. "Summer solstice" when the turning attached to this close
}

export type SeasonDecision = 'carry' | 'release' | 'cameToPass';

export interface Deity {
  id: string;
  name: string;
  icon: string;
  description?: string;
}

export interface ManifestationResult {
  id: string;
  note: string;
  date: string;
  type: 'sign' | 'manifested';
  signType?: SignType;
  imageUrl?: string; // Image of the manifestation sign
}

/**
 * The tangible ask. One per working ritual, spawned from the ritual's
 * tangibleOutcome ("the promotion lands"). This is what can stir, gather signs
 * and come to pass. Asks outlive cycles: they stay open until they land or are
 * released. On screen the user only ever sees the words they wrote — the word
 * "ask" never appears in UI copy.
 */
export interface ManifestationRecord {
  id: string;
  ritualId: string;
  ritualName: string;
  intention: string;
  categories: string[];
  category?: string; // Legacy support - will be migrated to categories on load
  deities: string[]; // Array of deity IDs
  status: 'brewing' | 'stirring' | 'spilled';
  results: ManifestationResult[];
  createdAt: string;
  essenceId?: string;        // the essence this ask was planted under
  askedInCycleId?: string;   // cycle key at creation — time-to-manifest is measured in moons from here
  cameToPassAt?: string;     // set when marked "It came to pass" (status → spilled)
  releasedAt?: string;       // set when released with honour — closed, never a failure state
  seasonDecision?: SeasonDecision; // last answer given at a season's turning
  ritualDeleted?: boolean;   // ritual removed with "Keep History": record survives orphan cleanup
}

export interface JournalEntry {
  id: string;
  date: string;
  notes: string;
  moods: string[];
  mood?: string; // Legacy support - will be migrated to moods on load
  results?: string;
  cosmicContext?: string;
  imageUrl?: string; // Image captured during/after ritual
}

// Standalone journal entry (not tied to a ritual)
export interface StandaloneJournalEntry {
  id: string;
  date: string;
  title: string;
  notes: string;
  mood?: string; // Legacy single-mood support - will migrate to moods on load
  moods?: string[]; // Array of mood IDs - allows multiple moods
  tags: string[];
  type: string; // Dynamic — managed via journalEntryTypes in AppContext
  imageUrl?: string; // Journal entry image
  prompt?: string;  // The whisper/prompt this entry answered, if any
}

export interface LibraryRitual {
  id: string;
  name: string;
  type?: RitualType; // default kind when this template is added to practice
  categories: string[];
  category?: string; // Legacy support - will be migrated to categories on load
  deities: string[]; // Array of deity IDs
  deities_?: string; // LEGACY: for future migration support
  description: string;
  intention: string;
  tangibleOutcome: string;
  ingredients?: string[];
  schedule: 'daily' | 'weekly' | 'moon_phase' | 'as_needed' | 'monthly' | 'per_cycle';
  scheduleDetail?: string;
  createdAt: string;
  timesPerformed: number;
  imageUrl?: string; // Featured image for the spell
  referenceImages?: string[]; // Multiple reference images (sigils, altar setups, inspiration, etc.)
}

export type RitualType = 'working' | 'standing';

export interface Ritual {
  id: string;
  name: string;
  /** The user removed this ritual's Library spell on purpose: never re-create one for it. */
  noLibrary?: boolean;
  /** Ids of asks the user deleted for this ritual: never re-create them. */
  dismissedAskIds?: string[];
  /**
   * working  — serves the cycle's essence and carries a tangible ask (tangibleOutcome).
   * standing — protection / ancestors / cleansing; recurring tending, no ask, no essence.
   * Optional for backward compat; backfilled on load (see AppContext migration).
   */
  type?: RitualType;
  categories: string[];
  category?: string; // Legacy support - will be migrated to categories on load
  deities: string[]; // Array of deity IDs
  deities_?: string; // LEGACY: for future migration support
  description: string;
  intention: string;
  tangibleOutcome: string;
  extraAsks?: string[]; // further tangible outcomes beyond the first — each becomes its own tracked ask
  ingredients?: string[];
  schedule: 'daily' | 'weekly' | 'moon_phase' | 'as_needed' | 'monthly' | 'per_cycle';
  scheduleDetail?: string;
  scheduledDate?: string; // ISO date for when it is next scheduled
  status: 'scheduled' | 'approaching' | 'completed' | 'overdue' | 'dismissed';
  createdAt: string;
  lastPerformed?: string;
  timesPerformed: number;
  journal: JournalEntry[];
  seriesId?: string; // Links propagated rituals together as a series
  /** Rule-based recurrence (see services/recurrence.ts). The pattern counts from this ISO datetime. */
  recurrenceAnchor?: string;
  /** Local day keys (YYYY-MM-DD) of occurrences that were performed. */
  completedDates?: string[];
  /** Local day keys of occurrences deliberately let pass. */
  skippedDates?: string[];
  /** Occurrences on or after this day no longer happen (schedule ended). */
  recurrenceEndDate?: string;
  consecutiveDays?: number; // Number of consecutive days this ritual spans
  groupId?: string; // Links consecutive-day ritual entries together
  libraryId?: string; // Links this practice instance back to its Library source
  imageUrl?: string; // Featured image for the spell
  referenceImages?: string[]; // Multiple reference images (sigils, altar setups, inspiration, etc.)
  /** Per-ritual reminder override. Undefined = follow the global setting; [] = no reminders. */
  reminderLeads?: Array<'3d' | '1d' | 'dayof'>;
}

/**
 * A deletion the user can undo. Deleting a ritual (or a whole series/group)
 * files the removed rituals and any manifestation records that went with them
 * here, instead of destroying them. Entries are restorable for 30 days from
 * the "Recently deleted" screen, then purged on load.
 */
export interface DeletedRitualBundle {
  id: string;            // deletion id
  deletedAt: string;
  label: string;         // display name (ritual or series name, cleaned)
  scope: 'ritual' | 'series' | 'group';
  rituals: Ritual[];
  manifestations: ManifestationRecord[]; // records removed by this deletion
}

// --- Helper Functions ---

/**
 * Backfill rule for rituals created before the working/standing split:
 * protection, ancestral, cleansing and devotional work holds the practice
 * (standing); everything else was outcome-directed (working).
 */
const STANDING_CATEGORY_PATTERN = /protect|ancest|cleans|devot/i;

export function inferRitualType(ritual: Pick<Ritual, 'categories' | 'category' | 'tangibleOutcome'>): RitualType {
  const cats = ritual.categories && ritual.categories.length > 0
    ? ritual.categories
    : (ritual.category ? [ritual.category] : []);
  if (cats.some(c => STANDING_CATEGORY_PATTERN.test(c))) return 'standing';
  return 'working';
}

export function getDaysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const todayDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetDay.getTime() - todayDay.getTime()) / (1000 * 60 * 60 * 24));
}

export function getComputedStatus(ritual: Ritual): 'scheduled' | 'approaching' | 'completed' | 'overdue' {
  if (ritual.status === 'completed') return 'completed';
  if (ritual.status === 'dismissed') return 'scheduled';
  // As-needed rituals without a scheduled date are always 'scheduled'
  if (ritual.schedule === 'as_needed' && !ritual.scheduledDate) return 'scheduled';
  if (ritual.scheduledDate) {
    const days = getDaysUntil(ritual.scheduledDate);
    if (days < 0) return 'overdue';
    if (days <= 3) return 'approaching';
  }
  return 'scheduled';
}

/**
 * Deduplicates rituals by logical group (seriesId > groupId > id)
 * and returns unique counts per computed status.
 */
export function getUniqueRitualCounts(rituals: Ritual[]): { scheduled: number; approaching: number; completed: number; overdue: number; total: number } {
  // Group rituals by their logical identity
  const groups = new Map<string, Ritual[]>();
  rituals.forEach(r => {
    const key = r.seriesId || r.groupId || r.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  });

  const counts = { scheduled: 0, approaching: 0, completed: 0, overdue: 0, total: 0 };

  groups.forEach(group => {
    counts.total++;
    // Determine aggregate status: worst uncompleted status wins
    // Priority: overdue > approaching > scheduled > completed (all must be completed)
    let hasOverdue = false;
    let hasApproaching = false;
    let hasScheduled = false;
    let allCompleted = true;

    group.forEach(r => {
      const s = getComputedStatus(r);
      if (s !== 'completed') allCompleted = false;
      if (s === 'overdue') hasOverdue = true;
      if (s === 'approaching') hasApproaching = true;
      if (s === 'scheduled') hasScheduled = true;
    });

    if (allCompleted) counts.completed++;
    else if (hasOverdue) counts.overdue++;
    else if (hasApproaching) counts.approaching++;
    else counts.scheduled++;
  });

  return counts;
}

export function getRecentActivity(rituals: Ritual[]) {
  const entries: (JournalEntry & { ritualName: string; ritualId: string; categories: string[]; primaryCategory: string })[] = [];
  rituals.forEach(r => {
    const categories = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
    r.journal.forEach(j => {
      entries.push({ ...j, ritualName: r.name, ritualId: r.id, categories, primaryCategory: categories[0] || '' });
    });
  });
  return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
