import React, { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CircleIcon from '../components/CircleIcon';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { theme } from '../constants/theme';
import StarField from '../components/StarField';
import { useCircle, PATH_OPTIONS, ACCENT_OPTIONS } from '../services/communityStore';
import { Avatar } from './(tabs)/community';

const GENDERS = ['Woman', 'Man', 'Non-binary', 'Trans woman', 'Trans man', 'Prefer not to say'];

export default function CircleEditProfileScreen() {
  const router = useRouter();
  const { myProfile, updateMyProfile, uploadAvatar } = useCircle();

  const [nickname, setNickname] = useState(myProfile?.craftName || '');
  const [bio, setBio] = useState(myProfile?.bio || '');
  const [intention, setIntention] = useState(myProfile?.intention || '');
  const [path, setPath] = useState<string[]>(myProfile?.path || []);
  const [customPath, setCustomPath] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [accent, setAccent] = useState(myProfile?.accentColor || '');
  const [gender, setGender] = useState(myProfile?.gender || '');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const exit = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/community' as any); };

  const togglePath = (p: string) => {
    Haptics.selectionAsync();
    setPath(prev => {
      if (prev.includes(p)) return prev.filter(x => x !== p);
      if (prev.length >= 2) return [prev[1], p]; // keep the newest two
      return [...prev, p];
    });
  };

  const previewColor = accent || myProfile?.avatarColor || '#C9A0DC';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StarField />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.topRow}>
            <Pressable onPress={exit} style={styles.backBtn} hitSlop={12}>
              <CircleIcon name="close" size={20} color="#8878A8" />
            </Pressable>
            <Text style={styles.topTitle}>Edit profile</Text>
            <Pressable
              style={[styles.saveBtn, saving && { opacity: 0.5 }]}
              disabled={saving}
              onPress={async () => {
                setSaving(true); setNote(null);
                const err = await updateMyProfile({ nickname, bio, intention, path, accentColor: accent, gender });
                setSaving(false);
                if (err) setNote(err);
                else exit();
              }}
            >
              <Text style={styles.saveBtnText}>{saving ? '...' : 'Save'}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            <View style={{ alignItems: 'center', marginBottom: 18 }}>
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
                <Avatar color={previewColor} glyph={myProfile?.avatarGlyph || '✦'} size={84} imageUrl={myProfile?.avatarUrl} />
                <View style={styles.avatarEditBadge}>
                  <CircleIcon name={avatarBusy ? 'hourglass' : 'camera'} size={13} color="#2A1F0A" />
                </View>
              </Pressable>
              <Text style={styles.photoHint}>{myProfile?.avatarUrl ? 'Tap to change your photo' : 'Tap to add a photo'}</Text>
            </View>

            <Text style={styles.fieldLabel}>COMMUNITY NICKNAME</Text>
            <TextInput style={styles.input} value={nickname} onChangeText={setNickname} placeholderTextColor="#8878A8" />

            <Text style={styles.fieldLabel}>BIO</Text>
            <TextInput style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]} value={bio} onChangeText={setBio} multiline placeholder="Building an altar, one small ritual at a time." placeholderTextColor="#8878A8" />

            <Text style={styles.fieldLabel}>CURRENT INTENTION</Text>
            <TextInput style={styles.input} value={intention} onChangeText={setIntention} placeholder="Seeking gentleness this season" placeholderTextColor="#8878A8" />

            <Text style={styles.fieldLabel}>YOUR PATH · PICK UP TO 2</Text>
            <View style={styles.chipWrap}>
              {PATH_OPTIONS.map(p => {
                const on = path.includes(p);
                return (
                  <Pressable key={p} style={[styles.chip, on && styles.chipOn]} onPress={() => togglePath(p)}>
                    <Text style={[styles.chipText, on && { color: '#E8C88A' }]}>{p}</Text>
                  </Pressable>
                );
              })}
              {path.filter(p => !PATH_OPTIONS.includes(p)).map(p => (
                <Pressable key={p} style={[styles.chip, styles.chipOn]} onPress={() => togglePath(p)}>
                  <Text style={[styles.chipText, { color: '#E8C88A' }]}>{p} ×</Text>
                </Pressable>
              ))}
              <Pressable style={[styles.chip, styles.chipAdd]} onPress={() => { Haptics.selectionAsync(); setShowCustom(v => !v); }}>
                <Text style={[styles.chipText, { color: '#E8C88A' }]}>+ Add your own</Text>
              </Pressable>
            </View>
            {showCustom ? (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={customPath}
                  onChangeText={setCustomPath}
                  placeholder="Name your path..."
                  placeholderTextColor="#8878A8"
                  autoFocus
                  onSubmitEditing={() => { if (customPath.trim()) { togglePath(customPath.trim()); setCustomPath(''); setShowCustom(false); } }}
                />
                <Pressable
                  style={[styles.addBtn, !customPath.trim() && { opacity: 0.4 }]}
                  disabled={!customPath.trim()}
                  onPress={() => { togglePath(customPath.trim()); setCustomPath(''); setShowCustom(false); }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#2A1F0A' }}>Add</Text>
                </Pressable>
              </View>
            ) : null}

            <Text style={styles.fieldLabel}>ACCENT COLOR</Text>
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              {ACCENT_OPTIONS.map(c => (
                <Pressable
                  key={c}
                  style={[styles.swatch, { backgroundColor: c }, accent === c && styles.swatchOn]}
                  onPress={() => { Haptics.selectionAsync(); setAccent(accent === c ? '' : c); }}
                >
                  {accent === c ? <CircleIcon name="check" size={15} color="#2A1F0A" /> : null}
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>GENDER (OPTIONAL)</Text>
            <View style={styles.chipWrap}>
              {GENDERS.map(g => {
                const on = gender === g;
                return (
                  <Pressable key={g} style={[styles.chip, on && styles.genderOn]} onPress={() => { Haptics.selectionAsync(); setGender(on ? '' : g); }}>
                    <Text style={[styles.chipText, on && { color: '#DFC4EB' }]}>{g}</Text>
                  </Pressable>
                );
              })}
            </View>

            {note ? <Text style={styles.note}>{note}</Text> : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
  },
  topTitle: { fontSize: 17, fontWeight: '700', color: '#F5D5E0', fontFamily: theme.fonts.serif },
  saveBtn: { backgroundColor: '#E8C88A', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#2A1F0A' },
  avatarEditBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 26, height: 26, borderRadius: 13, backgroundColor: '#E8C88A',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#1C0E3A',
  },
  photoHint: { fontSize: 13, color: '#8878A8', marginTop: 8 },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: '#8878A8', letterSpacing: 1.2, marginBottom: 6, marginTop: 6 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(201,160,220,0.28)',
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
    fontSize: 15, color: '#F5D5E0',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  chipOn: { backgroundColor: 'rgba(232,200,138,0.16)', borderColor: 'rgba(232,200,138,0.45)' },
  genderOn: { backgroundColor: 'rgba(201,160,220,0.18)', borderColor: 'rgba(201,160,220,0.55)' },
  chipAdd: { borderColor: 'rgba(232,200,138,0.45)', backgroundColor: 'rgba(232,200,138,0.08)' },
  chipText: { fontSize: 14, fontWeight: '600', color: '#8878A8' },
  addBtn: { backgroundColor: '#E8C88A', borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
  swatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 2, borderColor: '#F5D5E0' },
  note: { fontSize: 14, color: '#F09595', textAlign: 'center', marginTop: 8 },
});
