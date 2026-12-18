import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Platform } from 'react-native';
import { theme } from '../../constants/theme';
import { CIRCLE_ENABLED } from '../../constants/launch';

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          height: Platform.select({
            ios: insets.bottom + 60,
            android: insets.bottom + 60,
            // web: grow into the phone's home-indicator area instead of leaving a gap above it
            default: 'calc(70px + env(safe-area-inset-bottom, 0px))' as any,
          }),
          paddingTop: 8,
          paddingBottom: Platform.select({
            ios: insets.bottom + 8,
            android: insets.bottom + 8,
            default: 'calc(8px + env(safe-area-inset-bottom, 0px))' as any,
          }),
          backgroundColor: '#1C0E3A',
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.10)',
        },
        tabBarActiveTintColor: '#F3E6F7',
        tabBarInactiveTintColor: '#8E80A8',
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: 'Inter_500Medium',
          letterSpacing: 0.3,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="menu-book" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="rituals"
        options={{
          title: 'Rituals',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="candle" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="planetary"
        options={{
          title: 'Planets',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="brightness-7" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: 'Journal',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="edit-note" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          href: CIRCLE_ENABLED ? undefined : null, // Circle tab appears when the community launches
          title: 'Circle',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account-group-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
