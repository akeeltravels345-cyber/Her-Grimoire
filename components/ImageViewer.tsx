import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS } from 'react-native-reanimated';

/**
 * Full-screen image viewer for sigils and ritual photos.
 * Pinch to zoom (1x to 6x), drag to pan while zoomed, double-tap to toggle
 * zoom, swipe down (or tap) to dismiss when not zoomed. Gets its own
 * GestureHandlerRootView because gestures inside a Modal need one.
 */
export default function ImageViewer({ uri, visible, onClose }: {
  uri: string;
  visible: boolean;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      scale.value = 1; savedScale.value = 1;
      tx.value = 0; ty.value = 0; savedTx.value = 0; savedTy.value = 0;
    }
  }, [visible]);

  const pinch = Gesture.Pinch()
    .onUpdate(e => {
      const next = savedScale.value * e.scale;
      scale.value = Math.min(6, Math.max(1, next));
    })
    .onEnd(() => {
      if (scale.value <= 1.05) {
        scale.value = withTiming(1);
        tx.value = withTiming(0);
        ty.value = withTiming(0);
        savedScale.value = 1; savedTx.value = 0; savedTy.value = 0;
      } else {
        savedScale.value = scale.value;
        savedTx.value = tx.value; savedTy.value = ty.value;
      }
    });

  const pan = Gesture.Pan()
    .onUpdate(e => {
      if (savedScale.value > 1) {
        tx.value = savedTx.value + e.translationX;
        ty.value = savedTy.value + e.translationY;
      } else {
        // Unzoomed: vertical drag previews the dismiss
        ty.value = e.translationY * 0.6;
      }
    })
    .onEnd(e => {
      if (savedScale.value > 1) {
        savedTx.value = tx.value; savedTy.value = ty.value;
      } else if (Math.abs(e.translationY) > 110) {
        runOnJS(onClose)();
      } else {
        ty.value = withTiming(0);
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (savedScale.value > 1) {
        scale.value = withTiming(1); tx.value = withTiming(0); ty.value = withTiming(0);
        savedScale.value = 1; savedTx.value = 0; savedTy.value = 0;
      } else {
        scale.value = withTiming(2.8);
        savedScale.value = 2.8;
      }
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .onEnd(() => {
      if (savedScale.value <= 1) runOnJS(onClose)();
    });

  const gestures = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        <GestureDetector gesture={gestures}>
          <View style={styles.stage} collapsable={false}>
            <Animated.View style={animStyle}>
              <Image
                source={{ uri }}
                style={{ width, height }}
                contentFit="contain"
              />
            </Animated.View>
          </View>
        </GestureDetector>
        <Pressable
          style={[styles.close, { top: Platform.OS === 'ios' ? 58 : 28 }]}
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close full screen image"
        >
          <MaterialIcons name="close" size={22} color="#F5D5E0" />
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'rgba(8, 3, 20, 0.97)' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  close: {
    position: 'absolute',
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
