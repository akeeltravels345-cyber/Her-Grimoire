import React, { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, PanResponder, Dimensions } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../constants/theme';
import { F } from './rd';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastProps {
  /** Toast message text */
  message: string;
  /** Toast type (determines icon and color) */
  type: ToastType;
  /** Duration in ms before auto-dismiss (default 3000) */
  duration?: number;
  /** Optional custom icon */
  icon?: string;
  /** Called when toast is dismissed */
  onDismiss: () => void;
  /** Z-index for stacking multiple toasts */
  index?: number;
}

/**
 * Reusable toast notification component
 * Shows temporary feedback messages with auto-dismiss
 * Supports success, error, info, warning types
 * Dismissible via button or swipe
 */
export default function Toast({
  message,
  type,
  duration = 3000,
  icon,
  onDismiss,
  index = 0,
}: ToastProps) {
  const insets = useSafeAreaInsets();
  const slideAnim = React.useRef(new Animated.Value(-160)).current;
  useEffect(() => { Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, friction: 8 }).start(); }, []);
  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (evt, { dy }) => {
        // Only allow upward swipe
        if (dy < 0) {
          slideAnim.setValue(dy);
        }
      },
      onPanResponderRelease: (evt, { dy, vy }) => {
        // If swiped up significantly, dismiss
        if (dy < -50 || vy < -0.5) {
          Animated.timing(slideAnim, {
            toValue: -200,
            duration: 300,
            useNativeDriver: true,
          }).start(onDismiss);
        } else {
          // Reset position
          Animated.spring(slideAnim, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  // Auto-dismiss after duration
  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.timing(slideAnim, {
        toValue: -200,
        duration: 300,
        useNativeDriver: true,
      }).start(onDismiss);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, slideAnim, onDismiss]);

  // Gold for success, rose for problems, lavender for gentle notes.
  const tint = type === 'success' ? '#E3C98A' : type === 'error' ? '#E8A0AC' : type === 'warning' ? '#E8C38A' : '#D9C2E8';
  // "Title\nDetail" (or "Title · Detail") shows a small second line; trailing emoji are dropped.
  const clean = message.replace(/\s*[\u2728\u{1F300}-\u{1FAFF}\u2600-\u27BF]+\s*$/u, '').replace(/!\s*$/, '');
  const [title, ...rest] = clean.includes('\n') ? clean.split('\n') : [clean];
  const detail = rest.join(' ');

  const glyph = type === 'success' ? (
    <Svg width={16} height={16} viewBox="-5 -5 10 10"><Path d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill={tint} /></Svg>
  ) : type === 'info' ? (
    <Svg width={15} height={15} viewBox="0 0 24 24"><Path d="M15 3a9 9 0 1 0 6 15A7.5 7.5 0 0 1 15 3z" fill={tint} /></Svg>
  ) : (
    <MaterialIcons name={(icon as any) || 'error-outline'} size={17} color={tint} />
  );

  return (
    <Animated.View
      style={[styles.container, { transform: [{ translateY: slideAnim }], top: insets.top + 10 + index * 76 }]}
      {...panResponder.panHandlers}
      role="status"
      aria-live="polite"
    >
      <View style={[styles.toast, { borderColor: tint + '55' }]}>
        <View style={[styles.glyph, { backgroundColor: tint + '1F', borderColor: tint + '44' }]}>{glyph}</View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={2}>{title}</Text>
          {detail ? <Text style={styles.detail} numberOfLines={3}>{detail}</Text> : null}
        </View>
        <Pressable onPress={onDismiss} style={styles.dismissButton} hitSlop={8} accessibilityLabel="Dismiss">
          <MaterialIcons name="close" size={16} color="#8E80A8" />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', left: 16, right: 16, zIndex: 9999 },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 11, paddingLeft: 11, paddingRight: 12,
    borderRadius: 20, borderWidth: 1, backgroundColor: 'rgba(38,19,74,0.96)',
    shadowColor: '#0A0419', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.55, shadowRadius: 20, elevation: 8,
  },
  glyph: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'CormorantGaramond_500Medium', fontSize: 19, lineHeight: 22, color: '#F7EEF9' },
  detail: { fontFamily: F.sans, fontSize: 12.5, lineHeight: 17, color: '#CFC3E6', marginTop: 3 },
  dismissButton: { padding: 4 },
});
