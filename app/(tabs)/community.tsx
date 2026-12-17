import React, { useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Image, Animated, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../../components/CircleIcon';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { theme } from '../../constants/theme';
import StarField from '../../components/StarField';
import {
  useCircle, getProfile, timeAgo,
  CirclePost, CircleChallenge, CircleEvent, CircleProfile, TOPICS,
} from '../../services/communityStore';
import CircleAuthGate from '../../components/CircleAuthGate';

type Segment = 'feed' | 'challenges' | 'events' | 'self';

const GOLD = '#E8C88A';
const INK = '#F5D5E0';
const INK_SOFT = '#C4B0D8';
const MUTED = '#8878A8';

// ── Shared bits ──────────────────────────────────────────────────────────────

export function Avatar({ color, glyph, size = 38, imageUrl }: { color: string; glyph: string; size?: number; imageUrl?: string }) {
  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '33' }}
      />
    );
  }
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: color + '33', borderWidth: 1, borderColor: color + '66',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ fontSize: size * 0.42, color }}>{glyph}</Text>
    </View>
  );
}

/** Candle with a warm pop when lit — the app's reaction, animated like it matters. */
export function CandleButton({ lit, count, onToggle, label }: { lit: boolean; count: number; onToggle: () => void; label?: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pop = () => {
    onToggle();
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.45, useNativeDriver: true, speed: 40, bounciness: 12 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 8 }),
    ]).start();
  };
  return (
    <Pressable
      style={({ pressed }) => [styles.candleBtn, lit && styles.candleBtnLit, pressed && { opacity: 0.8 }]}
      onPress={() => { Haptics.selectionAsync(); pop(); }}
      hitSlop={6}
    >
      <Animated.Text style={{ fontSize: 14, transform: [{ scale }] }}>🕯</Animated.Text>
      <Text style={[styles.candleCount, lit && { color: GOLD }]}>
        {label ? (lit ? 'Lit' : 'Light') + (count > 0 ? ` · ${count}` : '') : (count > 0 ? String(count) : '')}
      </Text>
    </Pressable>
  );
}

// ── Post card — prototype feed item: hairline rows, 42px avatar, reactor stack ──

function FeedCandle({ post }: { post: CirclePost }) {
  const { profiles, toggleCandle, meId } = useCircle();
  const lit = meId ? post.candles.includes(meId) : false;
  const scale = useRef(new Animated.Value(1)).current;
  const reactors = post.candles.slice(-3).map(id => getProfile(profiles, id));
  const onPress = () => {
    Haptics.selectionAsync();
    toggleCandle(post.id);
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.45, useNativeDriver: true, speed: 40, bounciness: 12 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 8 }),
    ]).start();
  };
  return (
    <Pressable style={fd.candle} onPress={onPress} hitSlop={8}>
      <Animated.Text style={{ fontSize: 16, opacity: lit ? 1 : 0.5, transform: [{ scale }] }}>🕯</Animated.Text>
      {lit && reactors.length > 0 ? (
        <View style={{ flexDirection: 'row' }}>
          {reactors.map(r => (
            <View key={r.id} style={[fd.reactor, { backgroundColor: r.avatarColor + '33' }]}>
              <Text style={{ fontSize: 7, fontStyle: 'italic', fontWeight: '700', fontFamily: theme.fonts.serif, color: r.avatarColor }}>{r.avatarGlyph}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={[fd.candleCount, lit && { color: GOLD, fontWeight: '700' }]}>{post.candles.length}</Text>
    </Pressable>
  );
}

function PostCard({ post, mostLit, onOpen }: { post: CirclePost; mostLit?: boolean; onOpen: () => void }) {
  const router = useRouter();
  const { profiles, comments, challenges, toggleCandle, meId } = useCircle();
  const author = getProfile(profiles, post.authorId);
  const commentCount = comments.filter(c => c.postId === post.id).length;
  const lit = meId ? post.candles.includes(meId) : false;
  const challenge = post.challengeId ? challenges.find(c => c.id === post.challengeId) : undefined;
  const topic = post.topic ? TOPICS.find(t => t.id === post.topic) : undefined;

  const lastTap = useRef(0);
  const handlePress = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      if (!lit) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); toggleCandle(post.id); }
      return;
    }
    lastTap.current = now;
    setTimeout(() => { if (lastTap.current === now) onOpen(); }, 290);
  };
  const openAuthor = () => router.push({ pathname: '/circle-profile/[id]', params: { id: author.id } } as any);

  return (
    <View style={fd.item}>
      <View style={fd.itemHead}>
        <Pressable onPress={openAuthor} hitSlop={6}>
          <Avatar color={author.avatarColor} glyph={author.avatarGlyph} imageUrl={author.avatarUrl} size={42} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Pressable onPress={openAuthor} hitSlop={4}><Text style={fd.author}>{author.craftName}</Text></Pressable>
            {post.pinned ? <Text style={fd.flag}>PINNED</Text> : null}
            {mostLit ? <Text style={fd.flag}>🕯 MOST LIT TODAY</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 }}>
            <Text style={fd.time}>{timeAgo(post.createdAt)}</Text>
            {post.edited ? <Text style={fd.time}>· edited</Text> : null}
            {post.isQuestion && !post.answered ? <Text style={[fd.tag, { color: '#7EC4E8' }]}>· Question</Text> : null}
            {post.isQuestion && post.answered ? <Text style={[fd.tag, { color: '#7ED4A8' }]}>· Answered ✓</Text> : null}
          </View>
        </View>
      </View>

      {(topic || challenge) ? (
        <View style={fd.chipRow}>
          {topic ? (
            <Pressable style={fd.topicChip} onPress={() => router.push('/circle-topics' as any)}>
              <Text style={fd.topicChipText}>{topic.icon} {topic.label}</Text>
            </Pressable>
          ) : null}
          {challenge ? (
            <View style={fd.challengeChip}><Text style={fd.challengeChipText}>{challenge.emoji} {challenge.title}</Text></View>
          ) : null}
        </View>
      ) : null}

      <Pressable onPress={handlePress}>
        <Text style={fd.text}>{post.text}</Text>
        {post.imageUrls && post.imageUrls.length > 0 ? (
          <View style={fd.imageWrap}>
            {post.imageUrls.map((u, i) => (
              <Image key={i} source={{ uri: u }} style={post.imageUrls!.length === 1 ? fd.imageFull : fd.imageHalf} />
            ))}
          </View>
        ) : null}
      </Pressable>

      <View style={fd.actions}>
        <FeedCandle post={post} />
        <Pressable style={fd.reply} onPress={onOpen} hitSlop={6}>
          <CircleIcon name="chat" size={15} color={MUTED} strokeWidth={2} />
          <Text style={fd.replyText}>{commentCount > 0 ? String(commentCount) : 'Reply'}</Text>
        </Pressable>
        <Pressable style={{ marginLeft: 'auto' }} onPress={onOpen} hitSlop={8}>
          <CircleIcon name="share" size={15} color={MUTED} strokeWidth={2} />
        </Pressable>
      </View>
    </View>
  );
}

function SkeletonCard() {
  const pulse = useRef(new Animated.Value(0.4)).current;
  React.useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[styles.postCard, { opacity: pulse }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <View style={styles.skelAvatar} />
        <View style={{ gap: 6 }}>
          <View style={[styles.skelLine, { width: 110 }]} />
          <View style={[styles.skelLine, { width: 60, height: 8 }]} />
        </View>
      </View>
      <View style={[styles.skelLine, { width: '92%' }]} />
      <View style={[styles.skelLine, { width: '70%', marginTop: 8 }]} />
    </Animated.View>
  );
}

// ── Feed ─────────────────────────────────────────────────────────────────────

function FeedSegment() {
  const router = useRouter();
  const { posts, dailyPrompt, hydrated, hydrateError, hydrate, profiles, challenges, reflections, meId, lastSeenPostsAt, markFeedSeen } = useCircle();

  const sorted = useMemo(
    () => [...posts].sort((a, b) => (Number(b.pinned || false) - Number(a.pinned || false)) || b.createdAt.localeCompare(a.createdAt)),
    [posts]
  );

  const mostLitId = useMemo(() => {
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    let best: CirclePost | null = null;
    posts.forEach(p => {
      if (new Date(p.createdAt) >= todayStart && p.candles.length > 0 && (!best || p.candles.length > best.candles.length)) best = p;
    });
    return best ? (best as CirclePost).id : null;
  }, [posts]);

  const newCount = useMemo(() => {
    if (!lastSeenPostsAt) return 0;
    return posts.filter(p => new Date(p.createdAt).getTime() > lastSeenPostsAt && p.authorId !== meId).length;
  }, [posts, lastSeenPostsAt, meId]);

  const sharedReflections = useMemo(() =>
    reflections.filter(r => r.shared).slice(-3).reverse().map(r => ({
      ...r,
      author: getProfile(profiles, r.userId),
      challenge: challenges.find(c => c.id === r.challengeId),
    })), [reflections, profiles, challenges]);

  return (
    <>
      {newCount > 0 ? (
        <Pressable style={fd.newPill} onPress={() => { Haptics.selectionAsync(); markFeedSeen(); }}>
          <Text style={{ fontSize: 12 }}>🕯</Text>
          <Text style={fd.newPillText}>{newCount} new post{newCount === 1 ? '' : 's'} · tap to jump in</Text>
          <CircleIcon name="chevron-up" size={13} color={GOLD} strokeWidth={2.5} />
        </Pressable>
      ) : null}

      {/* Today's question — the gold moment */}
      <Pressable onPress={() => router.push({ pathname: '/circle-compose', params: { prompt: '1' } } as any)}>
        <LinearGradient colors={['rgba(232,200,138,0.16)', 'rgba(155,109,181,0.10)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={fd.prompt}>
          <Text style={fd.promptQuote}>❝</Text>
          <Text style={fd.promptEyebrow}>TODAY'S QUESTION</Text>
          <Text style={fd.promptText}>{dailyPrompt}</Text>
          <View style={fd.promptCta}><Text style={fd.promptCtaText}>Answer it →</Text></View>
        </LinearGradient>
      </Pressable>

      {sharedReflections.map(r => (
        <Pressable
          key={r.id}
          style={fd.reflection}
          onPress={() => r.challenge ? router.push({ pathname: '/circle-challenge/[id]', params: { id: r.challenge.id } } as any) : null}
        >
          <View style={fd.reflectionHead}>
            <Text style={{ fontSize: 11 }}>🕯</Text>
            <Text style={fd.reflectionAuthor}>{r.author.craftName}</Text>
            <Text style={fd.time}>reflected on</Text>
            <Text style={fd.reflectionChallenge}>{r.challenge ? r.challenge.title : 'a challenge'}</Text>
          </View>
          <Text style={fd.reflectionText}>"{r.text}"</Text>
          <Text style={[fd.time, { marginTop: 9 }]}>{timeAgo(r.createdAt)}</Text>
        </Pressable>
      ))}

      {!hydrated && !hydrateError ? (<><SkeletonCard /><SkeletonCard /><SkeletonCard /></>) : null}

      {!hydrated && hydrateError ? (
        <View style={styles.emptyFeed}>
          <Text style={styles.emptyFeedTitle}>The Circle is out of reach.</Text>
          <Text style={styles.emptyFeedSub}>Check your connection, then try again.</Text>
          <Pressable onPress={() => hydrate()} style={{ marginTop: 14, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 20, backgroundColor: theme.primary }}>
            <Text style={{ color: theme.background, fontWeight: '700' }}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {hydrated && sorted.length === 0 ? (
        <View style={styles.emptyFeed}>
          <Text style={styles.emptyFeedTitle}>The circle is quiet.</Text>
          <Text style={styles.emptyFeedSub}>Be the first voice. Answer the question, or share what brought you here.</Text>
        </View>
      ) : null}

      {sorted.map(p => (
        <PostCard
          key={p.id}
          post={p}
          mostLit={p.id === mostLitId}
          onOpen={() => router.push({ pathname: '/circle-post/[id]', params: { id: p.id } } as any)}
        />
      ))}
    </>
  );
}

// ── Challenges ───────────────────────────────────────────────────────────────

function ChallengeCard({ ch }: { ch: CircleChallenge }) {
  const router = useRouter();
  const { meId, profiles } = useCircle();
  const joined = meId ? ch.memberIds.includes(meId) : false;
  const now = Date.now();
  const started = new Date(ch.startsAt).getTime() <= now;
  const ended = new Date(ch.endsAt).getTime() < now;
  const daysLeft = Math.max(0, Math.ceil((new Date(ch.endsAt).getTime() - now) / 86400_000));
  const daysToStart = Math.max(0, Math.ceil((new Date(ch.startsAt).getTime() - now) / 86400_000));
  const progressPct = ended ? 100 : started ? Math.min(100, Math.round(((ch.durationDays - daysLeft) / Math.max(1, ch.durationDays)) * 100)) : 0;
  const meta = ended ? `Finished · ${ch.memberIds.length} joined`
    : started ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left · ${ch.memberIds.length} joined`
    : `Starts in ${daysToStart} day${daysToStart === 1 ? '' : 's'} · ${ch.memberIds.length} joined`;

  return (
    <Pressable
      style={({ pressed }) => [fd.card, pressed && { opacity: 0.94 }]}
      onPress={() => router.push({ pathname: '/circle-challenge/[id]', params: { id: ch.id } } as any)}
    >
      <LinearGradient colors={['rgba(232,200,138,0.13)', 'rgba(155,109,181,0.10)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={fd.cover100}>
        <Text style={fd.coverEmoji}>{ch.emoji}</Text>
        {joined && !ended ? <View style={fd.joinedBadge}><Text style={fd.joinedBadgeText}>JOINED</Text></View> : null}
        {ended ? <View style={fd.finishedBadge}><Text style={fd.finishedBadgeText}>FINISHED</Text></View> : null}
      </LinearGradient>
      <View style={{ padding: 16 }}>
        <Text style={fd.cardTitle}>{ch.title}</Text>
        <Text style={[fd.time, { marginTop: 3 }]}>{meta}</Text>
        {started ? (
          <View style={fd.progressBg}>
            <LinearGradient colors={[GOLD, '#C9A0DC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[fd.progressFill, { width: `${progressPct}%` }]} />
          </View>
        ) : null}
        <Text style={fd.cardBody}>{ch.description}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row' }}>
            {ch.memberIds.slice(0, 3).map(id => {
              const p = getProfile(profiles, id);
              return (
                <LinearGradient key={id} colors={[GOLD, '#C9A0DC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={fd.memberRing}>
                  <View style={fd.memberInner}><Avatar color={p.avatarColor} glyph={p.avatarGlyph} size={22} imageUrl={p.avatarUrl} /></View>
                </LinearGradient>
              );
            })}
          </View>
          <View style={{ flex: 1 }} />
          <Text style={fd.details}>Details →</Text>
        </View>
      </View>
    </Pressable>
  );
}

// ── Events ───────────────────────────────────────────────────────────────────

function EventCard({ ev }: { ev: CircleEvent }) {
  const { setRsvp, meId } = useCircle();
  const going = meId ? ev.going.includes(meId) : false;
  const interested = meId ? ev.interested.includes(meId) : false;
  const d = new Date(ev.startsAt);
  const past = d.getTime() < Date.now();
  const day = d.getDate();
  const month = d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
  const dateLabel = `${d.toLocaleDateString(undefined, { weekday: 'long' })} · ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}${ev.location ? ` · ${ev.location}` : ''}`;
  const countLabel = past
    ? `${ev.going.length} went`
    : `${ev.going.length} going${ev.interested.length > 0 ? ` · ${ev.interested.length} interested` : ''}`;

  return (
    <View style={fd.card}>
      <LinearGradient colors={['rgba(232,200,138,0.13)', 'rgba(155,109,181,0.10)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={fd.cover96}>
        <View style={fd.dateTile}>
          <Text style={fd.dateDay}>{day}</Text>
          <Text style={fd.dateMonth}>{month}</Text>
        </View>
        <Text style={[fd.coverEmoji, { left: undefined, right: 10 }]}>{ev.emoji}</Text>
      </LinearGradient>
      <View style={{ padding: 16 }}>
        <Text style={[fd.cardTitle, { fontSize: 16 }]}>{ev.title}</Text>
        <Text style={[fd.time, { marginTop: 2 }]}>{dateLabel}</Text>
        <Text style={fd.cardBody}>{ev.description}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[fd.time, { fontSize: 12, flex: 1 }]}>{countLabel}</Text>
          {!past ? (
            <>
              <Pressable
                style={[fd.rsvp, interested ? fd.rsvpInterestedOn : fd.rsvpInterestedOff]}
                onPress={() => { Haptics.selectionAsync(); setRsvp(ev.id, interested ? 'none' : 'interested'); }}
              >
                <Text style={[fd.rsvpText, { color: interested ? '#DFC4EB' : INK_SOFT }]}>{interested ? 'Interested ✓' : 'Interested'}</Text>
              </Pressable>
              <Pressable
                style={[fd.rsvp, going ? fd.rsvpGoingOn : fd.rsvpGoingOff]}
                onPress={() => { Haptics.selectionAsync(); setRsvp(ev.id, going ? 'none' : 'going'); }}
              >
                <Text style={[fd.rsvpText, { color: going ? '#2A1F0A' : GOLD }]}>{going ? 'Going ✓' : 'Going'}</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

// ── Self ─────────────────────────────────────────────────────────────────────

function SelfSegment() {
  const router = useRouter();
  const {
    profiles, posts, comments, meId, myProfile, myFriendIds,
    uploadAvatar, togglePinnedOwnPost,
  } = useCircle();
  const badgesByUser = useCircle(st => st.badgesByUser);
  const badges = badgesByUser[meId || ''] || [];
  const [avatarBusy, setAvatarBusy] = useState(false);
  const me = myProfile || getProfile(profiles, meId || '');

  const myPosts = posts.filter(p => p.authorId === meId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pinned = myPosts.find(p => p.id === me.pinnedPostId) || null;
  const unpinned = myPosts.filter(p => p.id !== me.pinnedPostId);
  const candlesLit = myPosts.reduce((n, p) => n + p.candles.length, 0);
  const moons = Math.max(1, Math.floor((Date.now() - new Date(me.joinedAt).getTime()) / (29.53 * 86400_000)));
  const joinedLabel = new Date(me.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const gallery = myPosts.flatMap(p => (p.imageUrls || []).map(u => ({ u, postId: p.id })));
  const friends = myFriendIds.map(id => getProfile(profiles, id));
  const cc = (id: string) => comments.filter(c => c.postId === id).length;
  const openPost = (id: string) => router.push({ pathname: '/circle-post/[id]', params: { id } } as any);

  const tiles = gallery.slice(1, 5);
  const moreCount = Math.max(0, gallery.length - 5);

  return (
    <View style={{ marginHorizontal: 2 }}>
      <View style={pf.heroWrap}>
        <Pressable
          disabled={avatarBusy}
          onPress={async () => {
            Haptics.selectionAsync();
            const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsEditing: true, aspect: [1, 1] });
            if (!r.canceled && r.assets[0]) {
              setAvatarBusy(true);
              await uploadAvatar(r.assets[0].uri);
              setAvatarBusy(false);
            }
          }}
        >
          <Avatar color={me.avatarColor} glyph={me.avatarGlyph} size={78} imageUrl={me.avatarUrl} />
          <View style={pf.camBadge}>
            <CircleIcon name={avatarBusy ? 'hourglass' : 'camera'} size={12} color="#2A1F0A" strokeWidth={2.2} />
          </View>
        </Pressable>
        <Text style={pf.name}>{me.craftName}</Text>
        {me.bio ? <Text style={pf.bio}>{me.bio}</Text> : null}
        {me.intention ? (
          <View style={pf.intention}>
            <Text style={{ fontSize: 11 }}>🕯</Text>
            <Text style={pf.intentionText}>{me.intention}</Text>
          </View>
        ) : null}
        <Text style={pf.joined}>In the circle since {joinedLabel} · {moons} moon{moons === 1 ? '' : 's'}</Text>
        {me.path.length > 0 ? (
          <View style={pf.pathRow}>
            {me.path.map(pth => <View key={pth} style={pf.pathChip}><Text style={pf.pathChipText}>{pth}</Text></View>)}
          </View>
        ) : null}
      </View>

      <View style={pf.stats}>
        <View style={pf.stat}><Text style={pf.statValue}>{myPosts.length}</Text><Text style={pf.statLabel}>POSTS</Text></View>
        <View style={pf.stat}><Text style={[pf.statValue, { color: GOLD }]}>{candlesLit}</Text><Text style={pf.statLabel}>CANDLES LIT</Text></View>
        <View style={pf.stat}><Text style={pf.statValue}>{moons}</Text><Text style={pf.statLabel}>MOONS</Text></View>
        <View style={pf.stat}><Text style={pf.statValue}>{friends.length}</Text><Text style={pf.statLabel}>FRIENDS</Text></View>
      </View>

      {friends.length > 0 ? (
        <View style={{ marginBottom: 22 }}>
          <Text style={pf.label}>FRIENDS · {friends.length}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            {friends.map(fr => (
              <Pressable key={fr.id} style={pf.friendCell} onPress={() => router.push({ pathname: '/circle-profile/[id]', params: { id: fr.id } } as any)}>
                <LinearGradient colors={['#7ED4A8', GOLD]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={pf.friendRing}>
                  <View style={pf.friendInner}>
                    <Avatar color={fr.avatarColor} glyph={fr.avatarGlyph} size={44} imageUrl={fr.avatarUrl} />
                  </View>
                </LinearGradient>
                <Text style={pf.friendName} numberOfLines={1}>{fr.craftName}</Text>
              </Pressable>
            ))}
            <Pressable style={pf.friendCell} onPress={() => router.push('/circle-search' as any)}>
              <View style={pf.friendAdd}><CircleIcon name="plus" size={16} color={MUTED} strokeWidth={2} /></View>
              <Text style={pf.friendName}>Add</Text>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}

      {badges.length > 0 ? (
        <View style={pf.badgeRow}>
          <View style={pf.badge}><Text style={{ fontSize: 12 }}>🕯</Text><Text style={pf.badgeText}>First Flame</Text></View>
        </View>
      ) : null}

      {gallery.length > 0 ? (
        <>
          <View style={pf.galleryHead}>
            <Text style={pf.label}>GALLERY</Text>
            {gallery.length > 5 ? <Text style={pf.seeAll}>See all →</Text> : null}
          </View>
          <View style={pf.galleryGrid}>
            <Pressable style={pf.galleryHero} onPress={() => openPost(gallery[0].postId)}>
              <Image source={{ uri: gallery[0].u }} style={pf.galleryImg} />
            </Pressable>
            <View style={pf.galleryTiles}>
              {tiles.map((t, i) => (
                <Pressable key={i} style={pf.galleryTile} onPress={() => openPost(t.postId)}>
                  <Image source={{ uri: t.u }} style={pf.galleryImg} />
                  {i === tiles.length - 1 && moreCount > 0 ? (
                    <View style={pf.galleryMore}><Text style={pf.galleryMoreText}>+{moreCount}</Text></View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          </View>
        </>
      ) : null}

      {pinned ? (
        <Pressable style={pf.postRow} onPress={() => openPost(pinned.id)}>
          <Text style={pf.pinnedLabel}>📌 PINNED</Text>
          <Text style={pf.postText}>{pinned.text}</Text>
          <View style={pf.postMeta}>
            <Text style={pf.postMetaText}>🕯 {pinned.candles.length}</Text>
            <Text style={pf.postMetaText}>💬 {cc(pinned.id)}</Text>
            <Pressable onPress={(e) => { e.stopPropagation?.(); togglePinnedOwnPost(pinned.id); }} hitSlop={8} style={{ marginLeft: 'auto' }}>
              <Text style={[pf.postMetaText, { color: GOLD }]}>Unpin</Text>
            </Pressable>
          </View>
        </Pressable>
      ) : null}

      <Text style={[pf.label, { marginTop: 18, marginBottom: 2 }]}>POSTS · {myPosts.length}</Text>
      {unpinned.map(p => (
        <Pressable key={p.id} style={pf.postRow} onPress={() => openPost(p.id)}>
          <Text style={pf.postText}>{p.text}</Text>
          <View style={pf.postMeta}>
            <Text style={pf.postMetaText}>🕯 {p.candles.length}</Text>
            <Text style={pf.postMetaText}>💬 {cc(p.id)}</Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={(e) => { e.stopPropagation?.(); togglePinnedOwnPost(p.id); }} hitSlop={8}>
              <Text style={{ fontSize: 13, color: MUTED }}>📌</Text>
            </Pressable>
            <Text style={pf.postTime}>{timeAgo(p.createdAt)}</Text>
          </View>
        </Pressable>
      ))}
      {myPosts.length === 0 ? <Text style={[pf.joined, { marginTop: 14, fontStyle: 'italic' }]}>Nothing shared yet. Your first words are waiting.</Text> : null}
    </View>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

export default function CircleScreen() {
  const router = useRouter();
  const {
    events, challenges, meId, myProfile, hydrate, profiles, onlineIds, notifications,
  } = useCircle();
  const [segment, setSegment] = useState<Segment>('feed');
  const [eventsView, setEventsView] = useState<'upcoming' | 'past'>('upcoming');
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => { setRefreshing(true); await hydrate(); setRefreshing(false); };

  const isStaff = myProfile && (myProfile.role === 'admin' || myProfile.role === 'keeper');
  const unreadNotifs = notifications.filter(n => !n.readAt).length;

  const upcoming = events.filter(e => new Date(e.startsAt).getTime() >= Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = events.filter(e => new Date(e.startsAt).getTime() < Date.now()).sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  // Presence row: online members first (excluding me), then recent members; cap 8
  const presenceRow = useMemo(() => {
    const others = profiles.filter(p => p.id !== meId);
    const online = others.filter(p => onlineIds.includes(p.id));
    const offline = others.filter(p => !onlineIds.includes(p.id));
    return [...online, ...offline].slice(0, 8).map(p => ({ p, online: onlineIds.includes(p.id) }));
  }, [profiles, onlineIds, meId]);
  const onlineCount = onlineIds.length;

  const showHero = segment === 'feed';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <CircleAuthGate>

        {segment === 'self' ? (
          <View style={pf.topBar}>
            <Pressable style={pf.topBtn} onPress={() => { Haptics.selectionAsync(); setSegment('feed'); }} hitSlop={6}>
              <CircleIcon name="arrow-left" size={18} color={MUTED} strokeWidth={2} />
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable style={pf.topBtn} onPress={() => router.push('/circle-edit-profile' as any)} hitSlop={6}>
                <CircleIcon name="pencil" size={16} color={MUTED} strokeWidth={2} />
              </Pressable>
              <Pressable style={pf.topBtn} onPress={() => router.push('/circle-settings' as any)} hitSlop={6}>
                <CircleIcon name="gear" size={17} color={MUTED} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={mh.wrap}>
            <View style={mh.row}>
              <Text style={mh.eyebrow}>VOL. III · CIRCLE JOURNAL</Text>
              <View style={mh.icons}>
                <Pressable onPress={() => router.push('/circle-search' as any)} hitSlop={10}>
                  <CircleIcon name="search" size={16} color={INK_SOFT} />
                </Pressable>
                <Pressable onPress={() => router.push('/circle-topics' as any)} hitSlop={10}>
                  <CircleIcon name="tag" size={16} color={INK_SOFT} />
                </Pressable>
                <Pressable onPress={() => router.push('/circle-notifications' as any)} hitSlop={10}>
                  <CircleIcon name="bell" size={16} color={INK_SOFT} />
                  {unreadNotifs > 0 ? <View style={mh.bellDot} /> : null}
                </Pressable>
                {isStaff ? (
                  <Pressable onPress={() => router.push('/circle-admin' as any)} hitSlop={10}>
                    <CircleIcon name="shield" size={16} color={GOLD} />
                  </Pressable>
                ) : null}
              </View>
            </View>
            <View style={mh.titleRow}>
              <Text style={mh.title}>The Circle</Text>
              <Pressable onPress={() => { Haptics.selectionAsync(); setSegment('self'); }} hitSlop={6}>
                <Avatar color={myProfile?.avatarColor || '#C9A0DC'} glyph={myProfile?.avatarGlyph || '✦'} size={34} imageUrl={myProfile?.avatarUrl} />
              </Pressable>
            </View>
            <LinearGradient colors={['rgba(232,200,138,0)', 'rgba(232,200,138,0.6)', 'rgba(232,200,138,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={mh.rule} />
            {showHero ? <Text style={mh.sub}>Share, ask, chill. No judgment, just witches.</Text> : null}
          </View>
        )}

        {/* Presence row */}
        {showHero ? (
          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presenceRow}>
              <Pressable style={styles.presenceCell} onPress={() => router.push({ pathname: '/circle-compose', params: { prompt: '1' } } as any)}>
                <LinearGradient colors={[GOLD, '#C9A0DC', '#7EC4E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.todayRing}>
                  <View style={styles.todayInner}><Text style={{ fontSize: 20 }}>🕯</Text></View>
                </LinearGradient>
                <Text style={styles.presenceName}>Today</Text>
              </Pressable>
              {presenceRow.map(({ p, online }) => (
                <Pressable key={p.id} style={styles.presenceCell} onPress={() => router.push({ pathname: '/circle-profile/[id]', params: { id: p.id } } as any)}>
                  <View>
                    <Avatar color={p.avatarColor} glyph={p.avatarGlyph} size={52} imageUrl={p.avatarUrl} />
                    {online ? <View style={styles.onlineDot} /> : null}
                  </View>
                  <Text style={styles.presenceName} numberOfLines={1}>{p.craftName.split(' ')[0]}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={styles.onlineCount}>
              {onlineCount <= 1 ? 'Just you here right now — light the first candle.' : `${onlineCount} witches online now`}
            </Text>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#C9A0DC" />}
        >
          {segment === 'feed' ? <FeedSegment /> : null}
          {segment === 'challenges' ? challenges.map(ch => <ChallengeCard key={ch.id} ch={ch} />) : null}
          {segment === 'events' ? (
            <>
              <View style={fd.evToggle}>
                {(['upcoming', 'past'] as const).map(v => (
                  <Pressable key={v} style={[fd.evChip, eventsView === v && fd.evChipOn]} onPress={() => setEventsView(v)}>
                    <Text style={[fd.evChipText, eventsView === v && { color: GOLD }]}>{v === 'upcoming' ? 'Upcoming' : 'Past'}</Text>
                  </Pressable>
                ))}
              </View>
              {(eventsView === 'upcoming' ? upcoming : past).map(ev => <EventCard key={ev.id} ev={ev} />)}
              {(eventsView === 'upcoming' ? upcoming : past).length === 0 ? (
                <Text style={styles.quietNote}>{eventsView === 'upcoming' ? 'No gatherings on the horizon yet.' : 'No past gatherings yet.'}</Text>
              ) : null}
            </>
          ) : null}
          {segment === 'self' ? <SelfSegment /> : null}
          <View style={{ height: 84 }} />
        </ScrollView>

        {/* Bottom nav — Feed · Challenges · [+] · Events · Self */}
        <View style={nv.bar}>
          <Pressable style={nv.item} onPress={() => { Haptics.selectionAsync(); setSegment('feed'); }}>
            <CircleIcon name="home" size={21} strokeWidth={2} color={segment === 'feed' ? GOLD : MUTED} />
            <Text style={[nv.label, segment === 'feed' && { color: GOLD }]}>Feed</Text>
          </Pressable>
          <Pressable style={nv.item} onPress={() => { Haptics.selectionAsync(); setSegment('challenges'); }}>
            <CircleIcon name="flame" size={21} strokeWidth={2} color={segment === 'challenges' ? GOLD : MUTED} />
            <Text style={[nv.label, segment === 'challenges' && { color: GOLD }]}>Challenges</Text>
          </Pressable>
          <Pressable style={nv.plus} onPress={() => { Haptics.selectionAsync(); router.push('/circle-compose' as any); }}>
            <CircleIcon name="plus" size={19} strokeWidth={2.4} color="#2A1F0A" />
          </Pressable>
          <Pressable style={nv.item} onPress={() => { Haptics.selectionAsync(); setSegment('events'); }}>
            <CircleIcon name="calendar" size={21} strokeWidth={2} color={segment === 'events' ? GOLD : MUTED} />
            <Text style={[nv.label, segment === 'events' && { color: GOLD }]}>Events</Text>
          </Pressable>
          <Pressable style={nv.item} onPress={() => { Haptics.selectionAsync(); setSegment('self'); }}>
            <View style={[nv.me, { borderColor: segment === 'self' ? GOLD : MUTED, backgroundColor: (myProfile?.avatarColor || '#C9A0DC') + '33' }]}>
              {myProfile?.avatarUrl
                ? <Image source={{ uri: myProfile.avatarUrl }} style={{ width: 18, height: 18, borderRadius: 9 }} />
                : <Text style={{ fontSize: 8, fontStyle: 'italic', fontWeight: '700', fontFamily: theme.fonts.serif, color: myProfile?.avatarColor || '#C9A0DC' }}>{myProfile?.avatarGlyph || '✦'}</Text>}
            </View>
            <Text style={[nv.label, segment === 'self' && { color: GOLD }]}>Self</Text>
          </Pressable>
        </View>

        </CircleAuthGate>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingHorizontal: 20, paddingTop: 10,
  },
  headerEyebrow: { fontSize: 9, fontWeight: '600', color: MUTED, letterSpacing: 1.8, marginBottom: 2 },
  headerTitle: { fontSize: 27, fontWeight: '700', color: INK, fontFamily: theme.fonts.serif },
  headerSub: {
    fontSize: 12, color: MUTED, fontStyle: 'italic', fontFamily: theme.fonts.serif,
    paddingHorizontal: 20, marginTop: 2, marginBottom: 10,
  },
  iconBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center', justifyContent: 'center',
  },
  adminBtn: { backgroundColor: 'rgba(232,200,138,0.1)', borderColor: 'rgba(232,200,138,0.35)' },
  bellDot: {
    position: 'absolute', top: 7, right: 8, width: 7, height: 7, borderRadius: 4,
    backgroundColor: GOLD, borderWidth: 1, borderColor: '#1C0E3A',
  },

  presenceRow: { paddingHorizontal: 20, gap: 14, paddingBottom: 4 },
  presenceCell: { alignItems: 'center', gap: 5, width: 58 },
  todayRing: { width: 56, height: 56, borderRadius: 28, padding: 2, alignItems: 'center', justifyContent: 'center' },
  todayInner: {
    width: '100%', height: '100%', borderRadius: 26, backgroundColor: '#2D1855',
    alignItems: 'center', justifyContent: 'center',
  },
  presenceName: { fontSize: 9.5, fontWeight: '700', color: '#DFC4EB' },
  onlineDot: {
    position: 'absolute', bottom: 1, right: 1, width: 12, height: 12, borderRadius: 6,
    backgroundColor: '#7ED4A8', borderWidth: 2, borderColor: '#1C0E3A',
  },
  onlineCount: { fontSize: 11, color: MUTED, paddingHorizontal: 20, marginTop: 6, marginBottom: 10 },

  scroll: { paddingHorizontal: 20 },

  newPostsPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12,
  },
  newPostsText: { fontSize: 12, fontWeight: '700', color: INK_SOFT },

  promptCard: {
    backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.28)',
    padding: 16, marginBottom: 14, overflow: 'hidden',
  },
  promptQuoteMark: {
    position: 'absolute', top: -14, left: 8, fontSize: 84, color: 'rgba(232,200,138,0.15)',
    fontFamily: theme.fonts.serif,
  },
  promptEyebrow: { fontSize: 9, fontWeight: '600', color: GOLD, letterSpacing: 1.6, marginBottom: 8 },
  promptText: {
    fontSize: 19, color: INK, fontFamily: theme.fonts.serif, fontStyle: 'italic', lineHeight: 27,
  },
  promptCta: {
    alignSelf: 'flex-start', backgroundColor: GOLD, borderRadius: 10,
    paddingHorizontal: 13, paddingVertical: 8, marginTop: 12,
  },
  promptCtaText: { fontSize: 12, fontWeight: '700', color: '#2A1F0A' },

  postCard: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    padding: 14, marginBottom: 12,
  },
  pinnedText: { fontSize: 9, fontWeight: '700', color: GOLD, letterSpacing: 1.2, marginBottom: 8 },
  mostLitText: { fontSize: 9, fontWeight: '700', color: GOLD, letterSpacing: 1.2, marginBottom: 8 },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  postAuthor: { fontSize: 14, fontWeight: '600', color: INK },
  attributionText: { fontSize: 12, fontWeight: '500', color: MUTED },
  postTime: { fontSize: 11, color: MUTED, marginTop: 1 },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, borderWidth: 1 },
  tagQuestion: { backgroundColor: 'rgba(126,196,232,0.12)', borderColor: 'rgba(126,196,232,0.35)' },
  tagAnswered: { backgroundColor: 'rgba(126,212,168,0.12)', borderColor: 'rgba(126,212,168,0.35)' },
  tagText: { fontSize: 10, fontWeight: '700' },
  postText: { fontSize: 15, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 22 },
  postImagesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  postImageFull: { width: '100%', height: 220, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' },
  postImageHalf: { width: '48.5%', height: 130, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  postActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  candleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    paddingHorizontal: 11, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
  },
  candleBtnLit: { backgroundColor: 'rgba(232,200,138,0.14)', borderColor: 'rgba(232,200,138,0.4)' },
  candleCount: { fontSize: 12, fontWeight: '600', color: MUTED },
  commentPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  commentCount: { fontSize: 12, fontWeight: '600', color: MUTED },
  topicChip: {
    marginLeft: 'auto', backgroundColor: 'rgba(201,160,220,0.12)', borderRadius: 10,
    paddingHorizontal: 9, paddingVertical: 4,
  },
  topicChipText: { fontSize: 10, fontWeight: '700', color: '#DFC4EB' },
  litByLine: { fontSize: 12, color: INK_SOFT, marginTop: 9, fontWeight: '600' },
  commentPreviewText: { fontSize: 13, color: INK_SOFT, lineHeight: 18 },
  commentPreviewAuthor: { fontWeight: '700', color: '#DFC4EB' },
  commentPreviewMore: { fontSize: 12, color: MUTED, marginTop: 4 },
  skelAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)' },
  skelLine: { height: 11, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' },

  reflectionCard: {
    backgroundColor: 'rgba(201,160,220,0.07)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.2)',
    padding: 14, marginBottom: 12,
  },
  reflectionMeta: { fontSize: 11, fontWeight: '700', color: MUTED, marginBottom: 6 },
  reflectionText: { fontSize: 14, color: '#E9DCF2', fontFamily: theme.fonts.serif, fontStyle: 'italic', lineHeight: 21, marginBottom: 6 },

  emptyFeed: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    padding: 22, alignItems: 'center',
  },
  emptyFeedTitle: { fontSize: 17, color: INK, fontFamily: theme.fonts.serif, marginBottom: 6 },
  emptyFeedSub: { fontSize: 13, color: MUTED, textAlign: 'center', lineHeight: 19 },

  bigCard: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    padding: 16, marginBottom: 12,
  },
  bigCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  emblemTile: {
    width: 46, height: 46, borderRadius: 12,
    backgroundColor: 'rgba(232,200,138,0.1)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  joinedPill: {
    borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4,
    borderWidth: 1, borderColor: 'rgba(126,212,168,0.4)', backgroundColor: 'rgba(126,212,168,0.1)',
  },
  joinedPillText: { fontSize: 9, fontWeight: '700', color: '#7ED4A8', letterSpacing: 0.8 },
  chTitle: { fontSize: 17, fontWeight: '700', color: INK, fontFamily: theme.fonts.serif },
  bigCardMeta: { fontSize: 12, color: MUTED, marginTop: 2, marginBottom: 8 },
  chProgressBg: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 10 },
  chProgressFill: { height: '100%', borderRadius: 2 },
  bigCardBody: { fontSize: 13, color: INK_SOFT, lineHeight: 19, marginBottom: 12 },
  participantRow: { flexDirection: 'row', alignItems: 'center' },
  joinBtn: {
    backgroundColor: 'rgba(232,200,138,0.14)', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 9,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.4)',
  },
  joinBtnText: { fontSize: 13, fontWeight: '700', color: GOLD },
  detailsLink: { fontSize: 12, fontWeight: '700', color: MUTED },

  dateTile: {
    width: 46, height: 50, borderRadius: 12,
    backgroundColor: 'rgba(201,160,220,0.1)', borderWidth: 1, borderColor: 'rgba(201,160,220,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  dateTileDay: { fontSize: 18, color: INK, fontFamily: theme.fonts.serif },
  dateTileMonth: { fontSize: 8, fontWeight: '700', color: MUTED, letterSpacing: 1 },
  rsvpCount: { fontSize: 12, color: MUTED },
  rsvpBtn: {
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginLeft: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  rsvpBtnActive: { backgroundColor: 'rgba(201,160,220,0.16)', borderColor: 'rgba(201,160,220,0.45)' },
  rsvpGoing: { borderColor: 'rgba(232,200,138,0.4)' },
  rsvpGoingActive: { backgroundColor: GOLD, borderColor: GOLD },
  rsvpBtnText: { fontSize: 13, fontWeight: '700', color: INK_SOFT },
  eventsToggle: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12, padding: 3, marginBottom: 12,
  },
  eventsToggleBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  eventsToggleOn: { backgroundColor: 'rgba(201,160,220,0.25)' },
  eventsToggleText: { fontSize: 13, fontWeight: '600', color: MUTED },

  // Self
  selfActionRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  avatarEditBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 26, height: 26, borderRadius: 13, backgroundColor: GOLD,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#1C0E3A',
  },
  selfName: { fontSize: 24, fontWeight: '700', color: INK, fontFamily: theme.fonts.serif, marginTop: 12 },
  selfBio: {
    fontSize: 14, color: INK_SOFT, fontFamily: theme.fonts.serif, fontStyle: 'italic',
    textAlign: 'center', marginTop: 4, lineHeight: 20, paddingHorizontal: 24,
  },
  intentionPill: {
    marginTop: 10, backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.3)',
    paddingHorizontal: 13, paddingVertical: 7,
  },
  intentionPillText: { fontSize: 12, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: GOLD },
  selfJoined: { fontSize: 11, color: MUTED, marginTop: 8 },
  pathRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  pathChip: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12, paddingVertical: 6,
  },
  pathChipText: { fontSize: 11, fontWeight: '600', color: INK_SOFT },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    paddingVertical: 12, paddingHorizontal: 4, alignSelf: 'stretch',
  },
  statCell: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.1)' },
  statValue: { fontSize: 19, color: INK, fontFamily: theme.fonts.serif },
  statLabel: { fontSize: 8, fontWeight: '600', color: MUTED, letterSpacing: 1, marginTop: 2 },
  sectionLabel: {
    fontSize: 10, fontWeight: '600', color: MUTED, letterSpacing: 1.4,
    marginTop: 18, marginBottom: 10,
  },
  friendCell: { alignItems: 'center', gap: 5, width: 56, marginRight: 8 },
  friendName: { fontSize: 9.5, fontWeight: '600', color: INK_SOFT },
  quietNote: { fontSize: 12, color: MUTED, fontStyle: 'italic' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 14,
    paddingHorizontal: 11, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.28)',
  },
  badgeText: { fontSize: 11, fontWeight: '600', color: GOLD },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  galleryImg: { width: '31.5%', aspectRatio: 1, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  postRow: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    padding: 14, marginBottom: 10,
  },
  postRowText: { fontSize: 14, color: '#E9DCF2', fontFamily: theme.fonts.serif, lineHeight: 20 },
  postRowMeta: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  postRowMetaText: { fontSize: 11, color: MUTED },

  bottomNav: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(24,16,44,0.94)',
    borderTopWidth: 1, borderTopColor: 'rgba(232,200,138,0.2)',
    paddingTop: 8, paddingBottom: 16, paddingHorizontal: 8,
  },
  navItem: { flex: 1, alignItems: 'center', gap: 3 },
  navLabel: { fontSize: 9, fontWeight: '700', color: MUTED },
  fab: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: GOLD,
    alignItems: 'center', justifyContent: 'center', marginTop: -22,
    shadowColor: GOLD, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 2 },
    borderWidth: 3, borderColor: 'rgba(232,200,138,0.35)',
  },
});

// Masthead — prototype: bare 16px icons, italic 38px Georgia title, 34px avatar, gold hairline
const mh = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 9, fontWeight: '600', color: MUTED, letterSpacing: 2 },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  bellDot: { position: 'absolute', top: -3, right: -4, width: 6, height: 6, borderRadius: 3, backgroundColor: GOLD },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 8 },
  title: { fontSize: 38, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: INK, letterSpacing: 0.3, lineHeight: 44 },
  rule: { height: 1, marginTop: 12 },
  sub: { fontSize: 12, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: MUTED, marginTop: 9 },
});

// Bottom nav — prototype: 64px bar, 21px icons, 46px gold plus lifted 16px
const nv = StyleSheet.create({
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 64,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    backgroundColor: 'rgba(24,16,44,0.92)',
    borderTopWidth: 1, borderTopColor: 'rgba(232,200,138,0.14)',
  },
  item: { alignItems: 'center', gap: 4 },
  label: { fontSize: 9, fontWeight: '700', color: MUTED },
  plus: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: GOLD,
    alignItems: 'center', justifyContent: 'center', marginTop: -16,
    shadowColor: GOLD, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
  },
  me: { width: 21, height: 21, borderRadius: 10.5, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});

// Self — prototype isProfile screen
const pf = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 4 },
  topBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center' },
  heroWrap: { alignItems: 'center', paddingTop: 14, paddingBottom: 8 },
  camBadge: {
    position: 'absolute', bottom: -2, right: -2, width: 26, height: 26, borderRadius: 13,
    backgroundColor: GOLD, borderWidth: 2, borderColor: '#1C0E3A', alignItems: 'center', justifyContent: 'center',
  },
  name: { fontSize: 23, fontWeight: '700', fontFamily: theme.fonts.serif, color: INK, marginTop: 12 },
  bio: { fontSize: 14, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: INK_SOFT, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  intention: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10,
    backgroundColor: 'rgba(232,200,138,0.1)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.25)',
    borderRadius: 14, paddingVertical: 6, paddingHorizontal: 12,
  },
  intentionText: { fontSize: 12, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: GOLD },
  joined: { fontSize: 11, color: MUTED, marginTop: 8 },
  pathRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
  pathChip: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10 },
  pathChipText: { fontSize: 10, fontWeight: '600', color: INK_SOFT },
  stats: { flexDirection: 'row', justifyContent: 'center', gap: 26, marginVertical: 18 },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700', color: INK },
  statLabel: { fontSize: 10, fontWeight: '600', letterSpacing: 0.6, color: MUTED, marginTop: 2 },
  label: { fontSize: 10, fontWeight: '600', letterSpacing: 1.4, color: MUTED, marginBottom: 10 },
  friendCell: { alignItems: 'center', gap: 6 },
  friendRing: { width: 52, height: 52, borderRadius: 26, padding: 2 },
  friendInner: { flex: 1, borderRadius: 24, borderWidth: 2, borderColor: '#241245', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  friendAdd: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  friendName: { fontSize: 9.5, fontWeight: '600', color: MUTED, maxWidth: 60 },
  badgeRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(232,200,138,0.1)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.28)',
    borderRadius: 14, paddingVertical: 6, paddingHorizontal: 11,
  },
  badgeText: { fontSize: 11, fontWeight: '600', color: GOLD },
  galleryHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seeAll: { fontSize: 11, fontWeight: '700', color: GOLD, marginBottom: 10 },
  galleryGrid: { flexDirection: 'row', gap: 6, height: 170, marginBottom: 20 },
  galleryHero: { flex: 1.4, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(232,200,138,0.14)' },
  galleryTiles: { flex: 2, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  galleryTile: { width: '48%', flexGrow: 1, height: 82, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(155,109,181,0.12)' },
  galleryImg: { width: '100%', height: '100%' },
  galleryMore: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(10,5,25,0.55)', alignItems: 'center', justifyContent: 'center' },
  galleryMoreText: { fontSize: 14, fontWeight: '700', color: INK },
  postRow: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  pinnedLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1.3, color: GOLD, marginBottom: 8 },
  postText: { fontSize: 15, fontFamily: theme.fonts.serif, color: '#E9DCF2', lineHeight: 22 },
  postMeta: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
  postMetaText: { fontSize: 12, fontWeight: '600', color: MUTED },
  postTime: { fontSize: 11, color: MUTED },
});

// Feed — prototype: hairline items, gradient prompt card, cover-band challenge/event cards
const fd = StyleSheet.create({
  newPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(232,200,138,0.1)', borderWidth: 1, borderColor: 'rgba(232,200,138,0.25)',
    borderRadius: 12, paddingVertical: 9, paddingHorizontal: 13, marginVertical: 14,
  },
  newPillText: { flex: 1, fontSize: 12, fontWeight: '700', color: GOLD },
  prompt: {
    position: 'relative', overflow: 'hidden', borderRadius: 18,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.25)',
    paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, marginTop: 14, marginBottom: 22,
  },
  promptQuote: { position: 'absolute', top: -14, left: 14, fontSize: 90, lineHeight: 90, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: 'rgba(232,200,138,0.18)' },
  promptEyebrow: { fontSize: 9, fontWeight: '700', letterSpacing: 1.6, color: GOLD, marginBottom: 10 },
  promptText: { fontSize: 21, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: INK, lineHeight: 29 },
  promptCta: { alignSelf: 'flex-start', backgroundColor: GOLD, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 16, marginTop: 14 },
  promptCtaText: { fontSize: 12, fontWeight: '700', color: '#2A1F0A' },
  reflection: {
    paddingTop: 16, paddingBottom: 16, paddingLeft: 14, marginBottom: 2,
    borderLeftWidth: 2, borderLeftColor: 'rgba(232,200,138,0.5)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  reflectionHead: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8, flexWrap: 'wrap' },
  reflectionAuthor: { fontSize: 12, fontWeight: '700', color: INK },
  reflectionChallenge: { fontSize: 11, fontWeight: '700', color: GOLD },
  reflectionText: { fontSize: 15, fontStyle: 'italic', fontFamily: theme.fonts.serif, color: '#E9DCF2', lineHeight: 23 },
  item: { paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  author: { fontSize: 15, fontWeight: '700', color: INK },
  flag: { fontSize: 9, fontWeight: '700', letterSpacing: 0.7, color: GOLD },
  time: { fontSize: 11, color: MUTED },
  tag: { fontSize: 10, fontWeight: '700' },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  topicChip: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: 20, paddingVertical: 3, paddingHorizontal: 10 },
  topicChipText: { fontSize: 10, fontWeight: '700', color: INK_SOFT },
  challengeChip: { borderWidth: 1, borderColor: 'rgba(232,200,138,0.3)', borderRadius: 20, paddingVertical: 3, paddingHorizontal: 10 },
  challengeChipText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3, color: GOLD },
  text: { fontSize: 15.5, fontFamily: theme.fonts.serif, color: '#E9DCF2', lineHeight: 24 },
  imageWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  imageFull: { width: '100%', height: 170, borderRadius: 14, backgroundColor: 'rgba(232,200,138,0.13)' },
  imageHalf: { width: '48.5%', flexGrow: 1, height: 120, borderRadius: 14, backgroundColor: 'rgba(232,200,138,0.13)' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 14 },
  candle: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  candleCount: { fontSize: 12, fontWeight: '600', color: MUTED },
  reactor: { width: 17, height: 17, borderRadius: 8.5, borderWidth: 1.5, borderColor: '#2D1855', alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  replyText: { fontSize: 12, fontWeight: '600', color: MUTED },
  card: { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  cover100: { height: 100, position: 'relative' },
  cover96: { height: 96, position: 'relative' },
  coverEmoji: { position: 'absolute', top: 10, left: 10, fontSize: 20 },
  joinedBadge: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(126,212,168,0.85)', borderRadius: 10, paddingVertical: 3, paddingHorizontal: 9 },
  joinedBadgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.4, color: '#0d2818' },
  finishedBadge: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(28,14,58,0.8)', borderRadius: 10, paddingVertical: 3, paddingHorizontal: 9 },
  finishedBadgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.4, color: MUTED },
  cardTitle: { fontSize: 17, fontWeight: '700', fontFamily: theme.fonts.serif, color: INK },
  progressBg: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 10, overflow: 'hidden' },
  progressFill: { height: '100%' },
  cardBody: { fontSize: 13, color: INK_SOFT, lineHeight: 20, marginTop: 12, marginBottom: 14 },
  memberRing: { width: 28, height: 28, borderRadius: 14, padding: 1.5, marginRight: -8 },
  memberInner: { flex: 1, borderRadius: 13, borderWidth: 1.5, borderColor: '#241245', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  details: { fontSize: 12, fontWeight: '700', color: MUTED },
  dateTile: { position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(28,14,58,0.85)', borderRadius: 10, paddingVertical: 5, paddingHorizontal: 10, minWidth: 34, alignItems: 'center' },
  dateDay: { fontSize: 14, fontWeight: '700', color: INK, lineHeight: 16 },
  dateMonth: { fontSize: 8, fontWeight: '700', letterSpacing: 0.5, color: MUTED },
  rsvp: { borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1 },
  rsvpText: { fontSize: 13, fontWeight: '700' },
  rsvpInterestedOff: { borderColor: 'rgba(255,255,255,0.14)' },
  rsvpInterestedOn: { backgroundColor: 'rgba(201,160,220,0.16)', borderColor: 'rgba(201,160,220,0.45)' },
  rsvpGoingOff: { borderColor: 'rgba(232,200,138,0.4)' },
  rsvpGoingOn: { backgroundColor: GOLD, borderColor: GOLD },
  evToggle: { flexDirection: 'row', gap: 8, marginBottom: 16, marginTop: 14 },
  evChip: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 14, paddingVertical: 7, paddingHorizontal: 14 },
  evChipOn: { backgroundColor: 'rgba(232,200,138,0.16)', borderColor: 'rgba(232,200,138,0.4)' },
  evChipText: { fontSize: 12, fontWeight: '700', color: MUTED },
});
