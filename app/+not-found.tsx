import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../constants/theme';
import { F, C, Moon } from '../components/rd';
import { TopBar, CircleBtn, GhostBtn } from '../components/rd/kit';

export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={[theme.background, '#1C0E3A']} style={StyleSheet.absoluteFillObject} />
      <TopBar left={<CircleBtn icon="chevron-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />} />
      <View style={styles.content}>
        <Moon size={190} hero phaseIndex={7} />
        <Text style={styles.cap}>PAGE NOT FOUND</Text>
        <Text style={styles.title}>This page has drifted{'\n'}beyond the veil.</Text>
        <Text style={styles.message}>Whatever you were looking for isn't here, but your grimoire is.</Text>
        <GhostBtn label="Return home" icon={<MaterialIcons name="menu-book" size={17} color={C.text} />} onPress={() => router.replace('/')} style={{ marginTop: 28, paddingHorizontal: 26 }} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, paddingBottom: 60 },
  cap: { fontFamily: F.sansMedium, fontSize: 11, letterSpacing: 1.8, color: C.goldDeep, marginTop: 30 },
  title: { fontFamily: F.displayItalic, fontSize: 38, lineHeight: 44, color: C.textStrong, textAlign: 'center', marginTop: 10 },
  message: { fontFamily: F.displayItalic, fontSize: 18, lineHeight: 24, color: C.textSoft, textAlign: 'center', marginTop: 12 },
});
