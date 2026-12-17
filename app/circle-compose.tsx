import React, { useState, useEffect } from 'react';
import {
  View, Text, Pressable, TextInput, StyleSheet, Platform, KeyboardAvoidingView, ScrollView, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle, TOPICS } from '../services/communityStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AGREEMENT_KEY = 'circle_agreement_v1';

export default function CircleComposeScreen() {
  const router = useRouter();
  const { prompt, challengeId } = useLocalSearchParams<{ prompt?: string; challengeId?: string }>();
  const { addPost, challenges, dailyPrompt, uploadPostImage } = useCircle();

  const answeringPrompt = prompt === '1';
  const challenge = challengeId ? challenges.find(c => c.id === challengeId) : undefined;

  const [text, setText] = useState('');
  const [isQuestion, setIsQuestion] = useState(false);
  const [topic, setTopic] = useState<string | undefined>(undefined);
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);

  // One-time community agreement: members join silently, so the agreement
  // shows the first time they go to speak.
  const [agreed, setAgreed] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(AGREEMENT_KEY).then(v => setAgreed(v === 'true')).catch(() => setAgreed(true));
  }, []);
  const acceptAgreement = () => {
    AsyncStorage.setItem(AGREEMENT_KEY, 'true').catch(() => {});
    setAgreed(true);
    Haptics.selectionAsync();
  };

  const exit = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/community' as any);
  };

  const pickImage = async () => {
    Haptics.selectionAsync();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
      allowsMultipleSelection: true,
      selectionLimit: 4,
    });
    if (!result.canceled) {
      setImageUris(prev => [...prev, ...result.assets.map(a => a.uri)].slice(0, 4));
    }
  };

  const post = async () => {
    if (!text.trim() || posting) return;
    setPosting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    let imageUrls: string[] = [];
    if (imageUris.length > 0) {
      const uploaded = await Promise.all(imageUris.map(u => uploadPostImage(u)));
      imageUrls = uploaded.filter((u): u is string => !!u);
    }
    await addPost(text, { isQuestion, challengeId: challenge?.id, imageUrls, topic });
    setPosting(false);
    exit();
  };

  if (agreed === false) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <StarField />
        <SafeAreaView style={{ flex: 1, justifyContent: 'center', padding: 28 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: theme.text, textAlign: 'center', marginBottom: 14 }}>Before you speak in the Circle</Text>
          <Text style={{ fontSize: 14, color: theme.textSecondary, lineHeight: 22, textAlign: 'center', marginBottom: 10 }}>
            The Circle is a shared space for practitioners. Be kind, keep what others share here sacred, and never post anything hateful, harassing, or unsafe. Posts are visible to the whole community, and moderators may remove what breaks this trust.
          </Text>
          <Pressable onPress={acceptAgreement} style={{ marginTop: 18, alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 34, borderRadius: 24, backgroundColor: theme.primary }}>
            <Text style={{ color: theme.background, fontWeight: '700', fontSize: 15 }}>I agree</Text>
          </Pressable>
          <Pressable onPress={exit} style={{ marginTop: 14, alignSelf: 'center' }}>
            <Text style={{ fontSize: 13, color: '#8878A8', textDecorationLine: 'underline' }}>Not now</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.topRow}>
            <Pressable onPress={exit} style={styles.backBtn} hitSlop={12}>
              <CircleIcon name="close" size={20} color="#8878A8" />
            </Pressable>
            <Text style={styles.topTitle}>Share with the circle</Text>
            <Pressable
              style={[styles.postBtn, (!text.trim() || posting) && { opacity: 0.4 }]}
              onPress={post}
              disabled={!text.trim() || posting}
            >
              <Text style={styles.postBtnText}>{posting ? 'Casting...' : 'Post'}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }} keyboardShouldPersistTaps="handled">
            {answeringPrompt ? (
              <View style={styles.promptEcho}>
                <Text style={styles.promptEchoLabel}>ANSWERING TODAY'S PROMPT</Text>
                <Text style={styles.promptEchoText}>{dailyPrompt}</Text>
              </View>
            ) : null}
            {challenge ? (
              <View style={styles.promptEcho}>
                <Text style={styles.promptEchoLabel}>CHECK-IN</Text>
                <Text style={styles.promptEchoText}>{challenge.emoji} {challenge.title}</Text>
              </View>
            ) : null}

            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder={answeringPrompt ? 'Today I...' : "What's on your heart?"}
              placeholderTextColor="#8878A8"
              multiline
              autoFocus
            />

            {imageUris.length > 0 ? (
              <View style={styles.imageRow}>
                {imageUris.map((uri, i) => (
                  <View key={i} style={styles.imageThumbWrap}>
                    <Image source={{ uri }} style={styles.imageThumb} />
                    <Pressable
                      style={styles.imageRemove}
                      onPress={() => setImageUris(prev => prev.filter((_, j) => j !== i))}
                      hitSlop={8}
                    >
                      <CircleIcon name="close" size={13} color="#F5D5E0" />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={styles.topicLabel}>TOPIC</Text>
            <View style={styles.topicRow}>
              {TOPICS.map(t => {
                const on = topic === t.id;
                return (
                  <Pressable
                    key={t.id}
                    style={[styles.topicOption, on && styles.topicOptionOn]}
                    onPress={() => { Haptics.selectionAsync(); setTopic(on ? undefined : t.id); }}
                  >
                    <Text style={[styles.topicOptionText, on && { color: '#E8C88A' }]}>{t.icon} {t.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.optionsRow}>
              <Pressable
                style={[styles.optionChip, isQuestion && styles.optionChipActive]}
                onPress={() => { Haptics.selectionAsync(); setIsQuestion(q => !q); }}
              >
                <CircleIcon name="question" size={15} color={isQuestion ? '#7EC4E8' : '#8878A8'} />
                <Text style={[styles.optionChipText, isQuestion && { color: '#7EC4E8' }]}>Question</Text>
              </Pressable>
              <Pressable style={styles.optionChip} onPress={pickImage}>
                <CircleIcon name="image" size={15} color="#8878A8" />
                <Text style={styles.optionChipText}>
                  {imageUris.length > 0 ? `Photos · ${imageUris.length}` : 'Photo'}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.gentleNote}>
              Shared with the circle only. Kind eyes, no judgment of paths.
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
  },
  topTitle: { fontSize: 14, fontWeight: '600', color: '#C4B0D8' },
  postBtn: {
    backgroundColor: '#E8C88A', borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 9,
  },
  postBtnText: { fontSize: 14, fontWeight: '700', color: '#2A1F0A' },

  promptEcho: {
    backgroundColor: 'rgba(232,200,138,0.1)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(232,200,138,0.28)',
    padding: 12, marginBottom: 14,
  },
  promptEchoLabel: { fontSize: 9, fontWeight: '600', color: '#E8C88A', letterSpacing: 1.4, marginBottom: 4 },
  promptEchoText: { fontSize: 14, color: '#F5D5E0', fontFamily: theme.fonts.serif, lineHeight: 20 },

  input: {
    minHeight: 140, fontSize: 17, color: '#F5D5E0',
    fontFamily: theme.fonts.serif, lineHeight: 25,
    textAlignVertical: 'top',
  },

  imageRow: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  imageThumbWrap: { position: 'relative' },
  imageThumb: { width: 74, height: 74, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)' },
  imageRemove: {
    position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10,
    backgroundColor: 'rgba(28,14,58,0.95)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  topicLabel: { fontSize: 9, fontWeight: '600', color: '#8878A8', letterSpacing: 1.4, marginTop: 16, marginBottom: 8 },
  topicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  topicOption: {
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  topicOptionOn: { backgroundColor: 'rgba(232,200,138,0.16)', borderColor: 'rgba(232,200,138,0.45)' },
  topicOptionText: { fontSize: 12, fontWeight: '600', color: '#8878A8' },
  optionsRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  optionChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  optionChipActive: { backgroundColor: 'rgba(126,196,232,0.12)', borderColor: 'rgba(126,196,232,0.4)' },
  optionChipText: { fontSize: 12, fontWeight: '600', color: '#8878A8' },
  soonTag: { fontSize: 9, color: '#8878A8', fontStyle: 'italic' },

  gentleNote: {
    fontSize: 12, color: '#8878A8', fontStyle: 'italic',
    marginTop: 18, textAlign: 'center',
  },
});
