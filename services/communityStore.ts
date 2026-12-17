// Circle community store — live Supabase backing (phase 2 of docs/COMMUNITY-spec.md).
// Same shape the screens were built against in the mock phase; actions are
// optimistic locally and write through to Supabase.
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabaseClient';
import { registerCirclePush, clearCirclePush } from './circlePush';

export interface CircleProfile {
  id: string;
  craftName: string;
  bio: string;
  avatarColor: string;
  avatarGlyph: string;
  avatarUrl?: string;
  joinedAt: string;
  badges: string[];
  role: 'member' | 'keeper' | 'admin';
  intention: string;      // "Seeking gentleness this season"
  path: string[];         // display path, pick up to 2
  accentColor: string;    // personal accent, '' = derived default
  gender?: string;
  country?: string;
  pinnedPostId?: string;
}

export interface CircleNotification {
  id: string;
  kind: string;           // candle | comment | friend | ...
  actorId?: string;
  subjectId?: string;
  createdAt: string;
  readAt?: string;
}

export interface CircleCheckin {
  challengeId: string;
  userId: string;
  day: number;
  note: string;
  createdAt: string;
}

export interface CircleReflection {
  id: string;
  challengeId: string;
  userId: string;
  text: string;
  shared: boolean;
  isFinal: boolean;
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  userId: string;
  kind: 'issue' | 'idea';
  text: string;
  status: string;
  createdAt: string;
}

export const TOPICS = [
  { id: 'grounding', label: 'Grounding', icon: '🌿' },
  { id: 'divination', label: 'Divination', icon: '🔮' },
  { id: 'altars', label: 'Altars & Ritual', icon: '🕯' },
  { id: 'community', label: 'Community', icon: '💜' },
  { id: 'moon', label: 'Moon Work', icon: '🌙' },
];

export const PATH_OPTIONS = ['Hoodoo', 'Wicca', 'Pagan', 'Ceremonial', 'Voodoo', 'Curious'];
export const ACCENT_OPTIONS = ['#C9A0DC', '#7FB0FF', '#7ED4A8', '#EC8FBE', '#E8C88A', '#7EC4E8'];
export const EDIT_WINDOW_MS = 20 * 60 * 1000;

export interface CircleComment {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface CirclePost {
  id: string;
  authorId: string;
  text: string;
  isQuestion: boolean;
  answered: boolean;
  imageHue?: string;
  imageEmoji?: string;
  imageUrls?: string[];
  challengeId?: string;
  topic?: string;
  edited?: boolean;
  createdAt: string;
  candles: string[];
  pinned?: boolean;
}

export interface CircleChallenge {
  id: string;
  title: string;
  description: string;
  emoji: string;
  startsAt: string;
  endsAt: string;
  memberIds: string[];
  durationDays: number;
  instructions: string;
  instructionType: 'text' | 'audio' | 'video';
  mediaUrl?: string;
  completedBy: string[];
}

export interface CircleEvent {
  id: string;
  title: string;
  description: string;
  emoji: string;
  startsAt: string;
  location: string;
  going: string[];
  interested: string[];
}

export const DAILY_PROMPT_FALLBACK = 'What is one small thing you did for yourself today, magical or not?';

// Deterministic avatar until photo uploads land: hash the name into the palette.
const AVATAR_COLORS = ['#C9A0DC', '#7EC4E8', '#EC8FBE', '#7ED4A8', '#E8C88A', '#A78BFA', '#F0997B'];
const AVATAR_GLYPHS = ['✦', '☾', '✧', '❧', '★', '✵', '✺'];
function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function mapProfile(row: any): CircleProfile {
  const h = hashCode(row.username || row.id);
  return {
    id: row.id,
    craftName: row.display_name,
    bio: row.bio || '',
    avatarColor: row.accent_color || AVATAR_COLORS[h % AVATAR_COLORS.length],
    avatarGlyph: AVATAR_GLYPHS[Math.floor(h / 7) % AVATAR_GLYPHS.length],
    avatarUrl: row.avatar_url || undefined,
    joinedAt: row.joined_at,
    badges: [],
    role: row.role || 'member',
    intention: row.intention || '',
    path: row.path || [],
    accentColor: row.accent_color || '',
    gender: row.gender || '',
    country: row.country || '',
    pinnedPostId: row.pinned_post_id || undefined,
  };
}

type AuthPhase = 'loading' | 'signedOut' | 'confirmEmail' | 'needsProfile' | 'ready';

interface CircleState {
  authPhase: AuthPhase;
  meId: string | null;
  myProfile: CircleProfile | null;
  dailyPrompt: string;
  profiles: CircleProfile[];
  posts: CirclePost[];
  comments: CircleComment[];
  challenges: CircleChallenge[];
  events: CircleEvent[];
  hydrated: boolean;
  hydrateError: string | null;

  badgesByUser: Record<string, string[]>;
  myFriendIds: string[];
  friendCounts: Record<string, number>;
  notifications: CircleNotification[];
  onlineIds: string[];
  myCheckins: CircleCheckin[];
  reflections: CircleReflection[];
  feedbackList: FeedbackItem[];
  lastSeenPostsAt: number;

  initAuth: () => void;
  signUp: (email: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  subscribeRealtime: () => void;
  uploadPostImage: (uri: string) => Promise<string | null>;
  reportContent: (subjectType: 'post' | 'comment' | 'profile', subjectId: string, reason: string) => Promise<boolean>;
  blockMember: (userId: string) => Promise<void>;
  removePost: (postId: string) => void;                    // staff
  togglePinPost: (postId: string) => void;                 // staff
  createChallenge: (c: { title: string; description: string; emoji: string; startsInDays: number; lastsDays: number; instructions?: string; instructionType?: 'text' | 'audio' | 'video'; mediaUrl?: string }) => Promise<string | null>;
  createEvent: (e: { title: string; description: string; emoji: string; startsAt: string; location: string }) => Promise<string | null>;
  updateMyProfile: (u: { nickname?: string; bio?: string; intention?: string; path?: string[]; accentColor?: string; gender?: string }) => Promise<string | null>;
  changePassword: (newPassword: string) => Promise<string | null>;
  uploadAvatar: (uri: string) => Promise<string | null>;
  toggleFriend: (userId: string) => void;
  markNotificationsRead: () => void;
  markFeedSeen: () => void;
  logCheckin: (challengeId: string, day: number, note: string) => Promise<void>;
  addReflection: (challengeId: string, text: string, shared: boolean, isFinal?: boolean) => Promise<void>;
  shareReflection: (id: string) => void;
  deleteReflection: (id: string) => void;
  finishChallenge: (challengeId: string) => void;
  sendFeedback: (kind: 'issue' | 'idea', text: string) => Promise<boolean>;
  fetchFeedback: () => Promise<void>;
  editPost: (postId: string, text: string) => void;
  deleteOwnPost: (postId: string) => void;
  togglePinnedOwnPost: (postId: string) => Promise<void>;
  uploadChallengeMedia: (uri: string, contentTypeHint?: string) => Promise<string | null>;
  createProfile: (input: {
    firstName: string;
    nickname: string;
    bio: string;
    practices: string[];
    experience: string;
    dob?: string;
    country?: string;
    gender?: string;
  }) => Promise<string | null>;
  hydrate: () => Promise<void>;

  addPost: (text: string, opts?: { isQuestion?: boolean; challengeId?: string; imageUrls?: string[]; topic?: string }) => Promise<void>;
  toggleCandle: (postId: string) => void;
  addComment: (postId: string, text: string) => Promise<void>;
  markAnswered: (postId: string) => void;
  toggleJoinChallenge: (challengeId: string) => void;
  setRsvp: (eventId: string, status: 'going' | 'interested' | 'none') => void;
}

let authInitialised = false;
let anonAttempted = false;
let profileAttempted = false;
let realtimeSubscribed = false;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

export const useCircle = create<CircleState>((set, get) => ({
  authPhase: 'loading',
  meId: null,
  myProfile: null,
  dailyPrompt: DAILY_PROMPT_FALLBACK,
  profiles: [],
  posts: [],
  comments: [],
  challenges: [],
  events: [],
  badgesByUser: {},
  myFriendIds: [],
  friendCounts: {},
  notifications: [],
  onlineIds: [],
  myCheckins: [],
  reflections: [],
  feedbackList: [],
  lastSeenPostsAt: 0,
  hydrated: false,
  hydrateError: null,

  initAuth: () => {
    if (authInitialised) return;
    authInitialised = true;

    // The Circle is a component of Grimoire, not a destination with a door:
    // members are recognised from the app itself. No session means we mint an
    // anonymous one; no community profile means we build one from the
    // practitioner's own Grimoire profile. The old welcome forms remain only
    // as a fallback when either silent step fails.
    const grimoireFirstName = async (): Promise<string> => {
      try {
        const raw = await AsyncStorage.getItem('grimoire_profile');
        const p = raw ? JSON.parse(raw) : null;
        const name = typeof p?.firstName === 'string' ? p.firstName.trim() : '';
        if (name) return name;
      } catch {}
      return 'Practitioner';
    };

    let sessionChain: Promise<void> = Promise.resolve();
    const onSessionInner = async (session: { user: { id: string } } | null) => {
      if (!session) {
        if (anonAttempted) {
          set({ authPhase: 'signedOut', meId: null, myProfile: null });
          return;
        }
        anonAttempted = true;
        set({ authPhase: 'loading', meId: null, myProfile: null });
        const { error } = await supabase.auth.signInAnonymously();
        if (error) set({ authPhase: 'signedOut', meId: null, myProfile: null });
        // On success onAuthStateChange fires again with the new session.
        return;
      }
      const uid = session.user.id;
      set({ meId: uid });
      const { data: profile, error: profileErr } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (profileErr) {
        // Network/server failure is not "no profile": do not create a
        // duplicate or push the member to the welcome form. Try again on the
        // next auth event or app start.
        set({ authPhase: 'signedOut' });
        return;
      }
      if (!profile) {
        if (profileAttempted) {
          set({ authPhase: 'needsProfile' });
          return;
        }
        profileAttempted = true;
        const name = await grimoireFirstName();
        const err = await get().createProfile({
          firstName: name, nickname: name, bio: '', practices: [], experience: '',
        });
        if (err) set({ authPhase: 'needsProfile' });
        return;
      }
      set({ myProfile: mapProfile(profile), authPhase: 'ready' });
      get().hydrate();
      get().subscribeRealtime();
      registerCirclePush(uid);
    };

    const onSession = (session: { user: { id: string } } | null) => {
      sessionChain = sessionChain.then(() => onSessionInner(session)).catch(() => {});
      return sessionChain;
    };
    supabase.auth.getSession().then(({ data }) => onSession(data.session as any));
    supabase.auth.onAuthStateChange((_event, session) => { onSession(session as any); });
  },

  signUp: async (email, password) => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return error.message;
    if (!data.session) {
      set({ authPhase: 'confirmEmail' });
    }
    return null;
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return error.message;
    return null;
  },

  signOut: async () => {
    const uid = get().meId;
    if (uid) await clearCirclePush(uid);
    await supabase.auth.signOut();
    set({ authPhase: 'signedOut', meId: null, myProfile: null, hydrated: false, posts: [], comments: [] });
  },

  createProfile: async ({ firstName, nickname, bio, practices, experience, dob, country, gender }) => {
    const meId = get().meId;
    if (!meId) return 'Not signed in.';
    const displayName = (nickname.trim() || firstName.trim());
    const base = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'sister';
    const username = `${base}_${meId.slice(0, 4)}`;
    const row: Record<string, unknown> = {
      id: meId,
      username,
      display_name: displayName,
      bio: bio.trim(),
      first_name: firstName.trim(),
      practices,
      experience,
      dob: dob || null,
      country: (country || '').trim(),
      gender: (gender || '').trim(),
      path: practices.slice(0, 2),
    };
    let { data, error } = await supabase.from('profiles').insert(row).select().single();
    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
      // Intake columns not migrated yet — fall back to the base profile so the
      // door never jams (run supabase/migration-welcome-fields.sql to collect).
      ({ data, error } = await supabase.from('profiles').insert({
        id: meId, username, display_name: displayName, bio: bio.trim(),
      }).select().single());
    }
    if (error) return error.message;
    set({ myProfile: mapProfile(data), authPhase: 'ready' });
    registerCirclePush(meId);
    get().hydrate();
    return null;
  },

  subscribeRealtime: () => {
    if (realtimeSubscribed) return;
    realtimeSubscribed = true;
    const refresh = () => {
      // Debounced: a burst of changes lands as one refetch.
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => { get().hydrate(); }, 800);
    };
    const channel = supabase.channel('circle-live');
    ['posts', 'comments', 'candles', 'challenges', 'events', 'challenge_members', 'event_rsvps', 'friends', 'notifications', 'challenge_checkins', 'challenge_reflections'].forEach(table => {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, refresh);
    });
    channel.subscribe();

    // Presence: the "witches online now" row
    const meId = get().meId;
    if (meId) {
      const presence = supabase.channel('circle-presence', { config: { presence: { key: meId } } });
      presence.on('presence', { event: 'sync' }, () => {
        const state = presence.presenceState();
        set({ onlineIds: Object.keys(state) });
      });
      presence.subscribe((status) => {
        if (status === 'SUBSCRIBED') presence.track({ at: Date.now() });
      });
    }
  },

  hydrate: async () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [profilesQ, postsQ, commentsQ, candlesQ, challengesQ, chMembersQ, eventsQ, rsvpsQ, promptQ, badgesQ] = await Promise.all([
        supabase.from('profiles').select('id,username,display_name,bio,avatar_url,joined_at,role,intention,path,accent_color,gender,country,pinned_post_id'),
        supabase.from('posts').select('*').is('removed_at', null).order('created_at', { ascending: false }).limit(200),
        supabase.from('comments').select('*').is('removed_at', null).order('created_at', { ascending: true }),
        supabase.from('candles').select('post_id,user_id'),
        supabase.from('challenges').select('*').order('starts_at', { ascending: true }),
        supabase.from('challenge_members').select('challenge_id,user_id,completed_at'),
        supabase.from('events').select('*').order('starts_at', { ascending: true }),
        supabase.from('event_rsvps').select('event_id,user_id,status'),
        supabase.from('prompts').select('text').eq('show_on', today).maybeSingle(),
        supabase.from('badges').select('user_id,badge'),
      ]);
      if (postsQ.error || profilesQ.error) {
        throw postsQ.error || profilesQ.error;
      }
      const meIdNow = get().meId;
      const [friendsQ, notifsQ, checkinsQ, reflectionsQ] = await Promise.all([
        supabase.from('friends').select('user_id,friend_id'),
        meIdNow ? supabase.from('notifications').select('*').eq('user_id', meIdNow).order('created_at', { ascending: false }).limit(50) : Promise.resolve({ data: [] } as any),
        meIdNow ? supabase.from('challenge_checkins').select('*').eq('user_id', meIdNow) : Promise.resolve({ data: [] } as any),
        supabase.from('challenge_reflections').select('*').order('created_at', { ascending: true }),
      ]);

      const candlesByPost = new Map<string, string[]>();
      (candlesQ.data || []).forEach((c: any) => {
        const arr = candlesByPost.get(c.post_id) || [];
        arr.push(c.user_id);
        candlesByPost.set(c.post_id, arr);
      });
      const membersByChallenge = new Map<string, string[]>();
      const completedByChallenge = new Map<string, string[]>();
      (chMembersQ.data || []).forEach((m: any) => {
        const arr = membersByChallenge.get(m.challenge_id) || [];
        arr.push(m.user_id);
        membersByChallenge.set(m.challenge_id, arr);
        if (m.completed_at) {
          const done = completedByChallenge.get(m.challenge_id) || [];
          done.push(m.user_id);
          completedByChallenge.set(m.challenge_id, done);
        }
      });
      const rsvpsByEvent = new Map<string, { going: string[]; interested: string[] }>();
      (rsvpsQ.data || []).forEach((r: any) => {
        const entry = rsvpsByEvent.get(r.event_id) || { going: [], interested: [] };
        (r.status === 'going' ? entry.going : entry.interested).push(r.user_id);
        rsvpsByEvent.set(r.event_id, entry);
      });

      const badgesByUser: Record<string, string[]> = {};
      (badgesQ.data || []).forEach((b: any) => {
        (badgesByUser[b.user_id] = badgesByUser[b.user_id] || []).push(b.badge);
      });

      const friendCounts: Record<string, number> = {};
      const myFriendIds: string[] = [];
      ((friendsQ as any).data || []).forEach((f: any) => {
        friendCounts[f.user_id] = (friendCounts[f.user_id] || 0) + 1;
        if (f.user_id === meIdNow) myFriendIds.push(f.friend_id);
      });

      set({
        myFriendIds,
        friendCounts,
        notifications: (((notifsQ as any).data) || []).map((n: any) => ({
          id: n.id, kind: n.kind, actorId: n.actor_id || undefined, subjectId: n.subject_id || undefined,
          createdAt: n.created_at, readAt: n.read_at || undefined,
        })),
        myCheckins: (((checkinsQ as any).data) || []).map((c: any) => ({
          challengeId: c.challenge_id, userId: c.user_id, day: c.day, note: c.note || '', createdAt: c.created_at,
        })),
        reflections: (((reflectionsQ as any).data) || []).map((r: any) => ({
          id: r.id, challengeId: r.challenge_id, userId: r.user_id, text: r.text,
          shared: r.shared, isFinal: r.is_final, createdAt: r.created_at,
        })),
        badgesByUser,
        profiles: (profilesQ.data || []).map((r: any) => ({ ...mapProfile(r), badges: badgesByUser[r.id] || [] })),
        posts: (postsQ.data || []).map((p: any) => ({
          id: p.id,
          authorId: p.author_id,
          text: p.text,
          isQuestion: p.is_question,
          answered: p.answered,
          imageUrls: p.image_urls || [],
          challengeId: p.challenge_id || undefined,
          topic: p.topic || undefined,
          edited: !!p.edited,
          createdAt: p.created_at,
          candles: candlesByPost.get(p.id) || [],
          pinned: p.pinned,
        })),
        comments: (commentsQ.data || []).map((c: any) => ({
          id: c.id, postId: c.post_id, authorId: c.author_id, text: c.text, createdAt: c.created_at,
        })),
        challenges: (challengesQ.data || []).map((c: any) => ({
          id: c.id, title: c.title, description: c.description, emoji: c.emoji || '✨',
          startsAt: c.starts_at, endsAt: c.ends_at,
          memberIds: membersByChallenge.get(c.id) || [],
          durationDays: c.duration_days || Math.max(1, Math.round((new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime()) / 86400000)),
          instructions: c.instructions || c.description || '',
          instructionType: c.instruction_type || 'text',
          mediaUrl: c.media_url || undefined,
          completedBy: completedByChallenge.get(c.id) || [],
        })),
        events: (eventsQ.data || []).map((e: any) => ({
          id: e.id, title: e.title, description: e.description, emoji: e.emoji || '🌕',
          startsAt: e.starts_at, location: e.location || '',
          going: rsvpsByEvent.get(e.id)?.going || [],
          interested: rsvpsByEvent.get(e.id)?.interested || [],
        })),
        dailyPrompt: promptQ.data?.text || DAILY_PROMPT_FALLBACK,
        hydrated: true,
        hydrateError: null,
      });
    } catch (e: any) {
      console.warn('[circle] hydrate failed', e);
      // Leave previous data in place; the feed shows a retry instead of
      // pretending the Circle is empty.
      set({ hydrateError: e?.message || 'Could not reach the Circle.' });
    }
  },

  addPost: async (text, opts) => {
    const meId = get().meId;
    if (!meId) return;
    const tempId = 'tmp_' + Date.now().toString(36);
    const optimistic: CirclePost = {
      id: tempId, authorId: meId, text: text.trim(),
      isQuestion: !!opts?.isQuestion, answered: false,
      imageUrls: opts?.imageUrls || [],
      topic: opts?.topic,
      challengeId: opts?.challengeId, createdAt: new Date().toISOString(), candles: [],
    };
    set(s => ({ posts: [optimistic, ...s.posts] }));
    let { data, error } = await supabase.from('posts').insert({
      author_id: meId, text: text.trim(),
      is_question: !!opts?.isQuestion, challenge_id: opts?.challengeId || null,
      image_urls: opts?.imageUrls || [],
      topic: opts?.topic || null,
    }).select().single();
    if (error && error.code === 'PGRST204') {
      // topic column not migrated yet — post without it rather than jam the door
      ({ data, error } = await supabase.from('posts').insert({
        author_id: meId, text: text.trim(),
        is_question: !!opts?.isQuestion, challenge_id: opts?.challengeId || null,
        image_urls: opts?.imageUrls || [],
      }).select().single());
    }
    if (error) {
      console.warn('[circle] addPost failed', error.message);
      set(s => ({ posts: s.posts.filter(p => p.id !== tempId) }));
      return;
    }
    set(s => ({ posts: s.posts.map(p => p.id === tempId ? { ...p, id: data.id, createdAt: data.created_at } : p) }));
  },

  toggleCandle: (postId) => {
    const { meId, posts } = get();
    if (!meId) return;
    const post = posts.find(p => p.id === postId);
    if (!post) return;
    const lit = post.candles.includes(meId);
    set(s => ({
      posts: s.posts.map(p => p.id !== postId ? p : {
        ...p, candles: lit ? p.candles.filter(c => c !== meId) : [...p.candles, meId],
      }),
    }));
    if (lit) {
      supabase.from('candles').delete().eq('post_id', postId).eq('user_id', meId)
        .then(({ error }) => error && console.warn('[circle] candle delete failed', error.message));
    } else {
      supabase.from('candles').insert({ post_id: postId, user_id: meId })
        .then(({ error }) => error && console.warn('[circle] candle insert failed', error.message));
    }
  },

  addComment: async (postId, text) => {
    const meId = get().meId;
    if (!meId) return;
    const tempId = 'tmp_' + Date.now().toString(36);
    set(s => ({
      comments: [...s.comments, { id: tempId, postId, authorId: meId, text: text.trim(), createdAt: new Date().toISOString() }],
    }));
    const { data, error } = await supabase.from('comments').insert({
      post_id: postId, author_id: meId, text: text.trim(),
    }).select().single();
    if (error) {
      console.warn('[circle] addComment failed', error.message);
      set(s => ({ comments: s.comments.filter(c => c.id !== tempId) }));
      return;
    }
    set(s => ({ comments: s.comments.map(c => c.id === tempId ? { ...c, id: data.id, createdAt: data.created_at } : c) }));
  },

  markAnswered: (postId) => {
    set(s => ({ posts: s.posts.map(p => p.id === postId ? { ...p, answered: true } : p) }));
    supabase.from('posts').update({ answered: true }).eq('id', postId)
      .then(({ error }) => error && console.warn('[circle] markAnswered failed', error.message));
  },

  toggleJoinChallenge: (challengeId) => {
    const { meId, challenges } = get();
    if (!meId) return;
    const ch = challenges.find(c => c.id === challengeId);
    if (!ch) return;
    const joined = ch.memberIds.includes(meId);
    set(s => ({
      challenges: s.challenges.map(c => c.id !== challengeId ? c : {
        ...c, memberIds: joined ? c.memberIds.filter(m => m !== meId) : [...c.memberIds, meId],
      }),
    }));
    if (joined) {
      supabase.from('challenge_members').delete().eq('challenge_id', challengeId).eq('user_id', meId)
        .then(({ error }) => error && console.warn('[circle] leave challenge failed', error.message));
    } else {
      supabase.from('challenge_members').insert({ challenge_id: challengeId, user_id: meId })
        .then(({ error }) => error && console.warn('[circle] join challenge failed', error.message));
    }
  },

  setRsvp: (eventId, status) => {
    const meId = get().meId;
    if (!meId) return;
    set(s => ({
      events: s.events.map(e => {
        if (e.id !== eventId) return e;
        const going = e.going.filter(g => g !== meId);
        const interested = e.interested.filter(g => g !== meId);
        if (status === 'going') going.push(meId);
        if (status === 'interested') interested.push(meId);
        return { ...e, going, interested };
      }),
    }));
    if (status === 'none') {
      supabase.from('event_rsvps').delete().eq('event_id', eventId).eq('user_id', meId)
        .then(({ error }) => error && console.warn('[circle] rsvp clear failed', error.message));
    } else {
      supabase.from('event_rsvps').upsert({ event_id: eventId, user_id: meId, status })
        .then(({ error }) => error && console.warn('[circle] rsvp failed', error.message));
    }
  },

  uploadPostImage: async (uri) => {
    const meId = get().meId;
    if (!meId) return null;
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const path = `${meId}/${Date.now().toString(36)}.${ext}`;
      const { error } = await supabase.storage.from('post-images').upload(path, blob, {
        contentType: blob.type || 'image/jpeg',
      });
      if (error) {
        console.warn('[circle] image upload failed', error.message);
        return null;
      }
      return supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
    } catch (e) {
      console.warn('[circle] image upload failed', e);
      return null;
    }
  },

  reportContent: async (subjectType, subjectId, reason) => {
    const meId = get().meId;
    if (!meId) return false;
    const { error } = await supabase.from('reports').insert({
      reporter_id: meId, subject_type: subjectType, subject_id: subjectId, reason: reason.trim(),
    });
    if (error) { console.warn('[circle] report failed', error.message); return false; }
    return true;
  },

  blockMember: async (userId) => {
    const meId = get().meId;
    if (!meId || userId === meId) return;
    await supabase.from('blocks').insert({ blocker_id: meId, blocked_id: userId });
    // Server-side RLS hides their content from now on; refresh to apply.
    await get().hydrate();
  },

  removePost: (postId) => {
    set(s => ({ posts: s.posts.filter(p => p.id !== postId) }));
    supabase.from('posts').update({ removed_at: new Date().toISOString() }).eq('id', postId)
      .then(({ error }) => error && console.warn('[circle] remove failed', error.message));
  },

  togglePinPost: (postId) => {
    const post = get().posts.find(p => p.id === postId);
    if (!post) return;
    const pinned = !post.pinned;
    set(s => ({ posts: s.posts.map(p => p.id === postId ? { ...p, pinned } : p) }));
    supabase.from('posts').update({ pinned }).eq('id', postId)
      .then(({ error }) => error && console.warn('[circle] pin failed', error.message));
  },

  createChallenge: async ({ title, description, emoji, startsInDays, lastsDays, instructions, instructionType, mediaUrl }) => {
    const meId = get().meId;
    const startsAt = new Date(Date.now() + startsInDays * 86400_000);
    const endsAt = new Date(startsAt.getTime() + Math.max(1, lastsDays) * 86400_000);
    const { error } = await supabase.from('challenges').insert({
      title: title.trim(), description: description.trim(), emoji: emoji.trim() || '✨',
      starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), created_by: meId,
      duration_days: Math.max(1, lastsDays),
      instructions: (instructions || '').trim(),
      instruction_type: instructionType || 'text',
      media_url: mediaUrl || null,
    });
    if (error) return error.message;
    await get().hydrate();
    return null;
  },

  createEvent: async ({ title, description, emoji, startsAt, location }) => {
    const meId = get().meId;
    const when = new Date(startsAt);
    if (isNaN(when.getTime())) return 'Date not understood. Use YYYY-MM-DD HH:MM.';
    const { error } = await supabase.from('events').insert({
      title: title.trim(), description: description.trim(), emoji: emoji.trim() || '🌕',
      starts_at: when.toISOString(), location: location.trim(), created_by: meId,
    });
    if (error) return error.message;
    await get().hydrate();
    return null;
  },

  updateMyProfile: async ({ nickname, bio, intention, path, accentColor, gender }) => {
    const { meId, myProfile } = get();
    if (!meId) return 'Not signed in.';
    const updates: Record<string, unknown> = {};
    if (nickname !== undefined && nickname.trim()) updates.display_name = nickname.trim();
    if (bio !== undefined) updates.bio = bio.trim();
    if (intention !== undefined) updates.intention = intention.trim();
    if (path !== undefined) updates.path = path.slice(0, 2);
    if (accentColor !== undefined) updates.accent_color = accentColor;
    if (gender !== undefined) updates.gender = gender;
    if (Object.keys(updates).length === 0) return null;
    const { data, error } = await supabase.from('profiles').update(updates).eq('id', meId).select().single();
    if (error) return error.message;
    set({ myProfile: { ...(myProfile as CircleProfile), ...mapProfile(data) } });
    await get().hydrate();
    return null;
  },

  changePassword: async (newPassword) => {
    if (newPassword.length < 6) return 'At least 6 characters.';
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return error.message;
    return null;
  },

  toggleFriend: (userId) => {
    const { meId, myFriendIds } = get();
    if (!meId || userId === meId) return;
    const isFriend = myFriendIds.includes(userId);
    set(st => ({
      myFriendIds: isFriend ? st.myFriendIds.filter(f => f !== userId) : [...st.myFriendIds, userId],
      friendCounts: { ...st.friendCounts, [meId]: Math.max(0, (st.friendCounts[meId] || 0) + (isFriend ? -1 : 1)) },
    }));
    if (isFriend) {
      supabase.from('friends').delete().eq('user_id', meId).eq('friend_id', userId)
        .then(({ error }) => error && console.warn('[circle] unfriend failed', error.message));
    } else {
      supabase.from('friends').insert({ user_id: meId, friend_id: userId })
        .then(({ error }) => error && console.warn('[circle] friend failed', error.message));
    }
  },

  markNotificationsRead: () => {
    const meId = get().meId;
    if (!meId) return;
    const now = new Date().toISOString();
    set(st => ({ notifications: st.notifications.map(n => n.readAt ? n : { ...n, readAt: now }) }));
    supabase.from('notifications').update({ read_at: now }).eq('user_id', meId).is('read_at', null)
      .then(({ error }) => error && console.warn('[circle] notif read failed', error.message));
  },

  markFeedSeen: () => set({ lastSeenPostsAt: Date.now() }),

  logCheckin: async (challengeId, day, note) => {
    const meId = get().meId;
    if (!meId) return;
    const checkin: CircleCheckin = { challengeId, userId: meId, day, note: note.trim(), createdAt: new Date().toISOString() };
    set(st => ({ myCheckins: [...st.myCheckins.filter(c => !(c.challengeId === challengeId && c.day === day)), checkin] }));
    const { error } = await supabase.from('challenge_checkins').upsert({
      challenge_id: challengeId, user_id: meId, day, note: note.trim(),
    });
    if (error) console.warn('[circle] checkin failed', error.message);
  },

  addReflection: async (challengeId, text, shared, isFinal = false) => {
    const meId = get().meId;
    if (!meId || !text.trim()) return;
    const tempId = 'tmp_' + Date.now().toString(36);
    set(st => ({
      reflections: [...st.reflections, {
        id: tempId, challengeId, userId: meId, text: text.trim(), shared, isFinal, createdAt: new Date().toISOString(),
      }],
    }));
    const { data, error } = await supabase.from('challenge_reflections').insert({
      challenge_id: challengeId, user_id: meId, text: text.trim(), shared, is_final: isFinal,
    }).select().single();
    if (error) {
      console.warn('[circle] reflection failed', error.message);
      set(st => ({ reflections: st.reflections.filter(r => r.id !== tempId) }));
      return;
    }
    set(st => ({ reflections: st.reflections.map(r => r.id === tempId ? { ...r, id: data.id } : r) }));
  },

  shareReflection: (id) => {
    set(st => ({ reflections: st.reflections.map(r => r.id === id ? { ...r, shared: true } : r) }));
    supabase.from('challenge_reflections').update({ shared: true }).eq('id', id)
      .then(({ error }) => error && console.warn('[circle] share reflection failed', error.message));
  },

  deleteReflection: (id) => {
    set(st => ({ reflections: st.reflections.filter(r => r.id !== id) }));
    supabase.from('challenge_reflections').delete().eq('id', id)
      .then(({ error }) => error && console.warn('[circle] delete reflection failed', error.message));
  },

  finishChallenge: (challengeId) => {
    const meId = get().meId;
    if (!meId) return;
    set(st => ({
      challenges: st.challenges.map(c => c.id === challengeId && !c.completedBy.includes(meId)
        ? { ...c, completedBy: [...c.completedBy, meId] } : c),
    }));
    supabase.from('challenge_members').update({ completed_at: new Date().toISOString() })
      .eq('challenge_id', challengeId).eq('user_id', meId)
      .then(({ error }) => error && console.warn('[circle] finish challenge failed', error.message));
  },

  sendFeedback: async (kind, text) => {
    const meId = get().meId;
    if (!meId || !text.trim()) return false;
    const { error } = await supabase.from('feedback').insert({ user_id: meId, kind, text: text.trim() });
    if (error) { console.warn('[circle] feedback failed', error.message); return false; }
    return true;
  },

  fetchFeedback: async () => {
    const { data } = await supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(50);
    set({
      feedbackList: (data || []).map((f: any) => ({
        id: f.id, userId: f.user_id, kind: f.kind, text: f.text, status: f.status, createdAt: f.created_at,
      })),
    });
  },

  editPost: (postId, text) => {
    set(st => ({ posts: st.posts.map(p => p.id === postId ? { ...p, text: text.trim(), edited: true } : p) }));
    supabase.from('posts').update({ text: text.trim(), edited: true }).eq('id', postId)
      .then(({ error }) => error && console.warn('[circle] edit post failed', error.message));
  },

  deleteOwnPost: (postId) => {
    set(st => ({ posts: st.posts.filter(p => p.id !== postId) }));
    supabase.from('posts').update({ removed_at: new Date().toISOString() }).eq('id', postId)
      .then(({ error }) => error && console.warn('[circle] delete post failed', error.message));
  },

  togglePinnedOwnPost: async (postId) => {
    const { meId, myProfile } = get();
    if (!meId || !myProfile) return;
    const next = myProfile.pinnedPostId === postId ? null : postId;
    set({ myProfile: { ...myProfile, pinnedPostId: next || undefined } });
    await supabase.from('profiles').update({ pinned_post_id: next }).eq('id', meId);
    get().hydrate();
  },

  uploadChallengeMedia: async (uri, contentTypeHint) => {
    const meId = get().meId;
    if (!meId) return null;
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      const type = blob.type || contentTypeHint || 'application/octet-stream';
      const ext = (type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace('mpeg', 'mp3');
      const path = `${meId}/${Date.now().toString(36)}.${ext}`;
      const { error } = await supabase.storage.from('challenge-media').upload(path, blob, { contentType: type });
      if (error) { console.warn('[circle] media upload failed', error.message); return null; }
      return supabase.storage.from('challenge-media').getPublicUrl(path).data.publicUrl;
    } catch (e) {
      console.warn('[circle] media upload failed', e);
      return null;
    }
  },

  uploadAvatar: async (uri) => {
    const { meId, myProfile } = get();
    if (!meId) return 'Not signed in.';
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const path = `${meId}/avatar-${Date.now().toString(36)}.${ext}`;
      const { error } = await supabase.storage.from('avatars').upload(path, blob, {
        contentType: blob.type || 'image/jpeg',
      });
      if (error) return error.message;
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const { error: updErr } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', meId);
      if (updErr) return updErr.message;
      if (myProfile) set({ myProfile: { ...myProfile, avatarUrl: url } });
      await get().hydrate();
      return null;
    } catch (e: any) {
      return e?.message || 'Upload failed.';
    }
  },
}));

const FALLBACK_PROFILE: CircleProfile = {
  id: 'unknown', craftName: 'A sister', bio: '', avatarColor: '#8878A8', avatarGlyph: '✧',
  joinedAt: new Date(0).toISOString(), badges: [], role: 'member',
  intention: '', path: [], accentColor: '',
};

export function getProfile(profiles: CircleProfile[], id: string): CircleProfile {
  return profiles.find(p => p.id === id) || FALLBACK_PROFILE;
}

export function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}
