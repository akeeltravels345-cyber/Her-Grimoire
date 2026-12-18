import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../constants/theme';
import { F } from '../components/rd';

export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={[theme.background, '#1C0E3A']}
        style={StyleSheet.absoluteFillObject}
      />

      <View style={styles.content}>
        <MaterialIcons name="auto-awesome" size={72} color={theme.primary} />
        <Text style={styles.title}>Page Not Found</Text>
        <Text style={styles.message}>
          This page has slipped into the shadows. Return to your altar and carry on.
        </Text>

        <TouchableOpacity
          style={styles.homeButton}
          onPress={() => router.replace('/')}
        >
          <Text style={styles.homeButtonText}>Return Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  title: { fontFamily: F.display, fontSize: 33, color: theme.text, marginTop: 20, marginBottom: 10 },
  message: { fontFamily: F.sans, fontSize: 16, color: theme.textSecondary, textAlign: 'center', marginBottom: 40, lineHeight: 22 },
  homeButton: { backgroundColor: theme.primary, paddingHorizontal: 30, paddingVertical: 15, borderRadius: 25 },
  homeButtonText: { fontFamily: F.sansSemi, color: theme.background, fontSize: 16 },
});
