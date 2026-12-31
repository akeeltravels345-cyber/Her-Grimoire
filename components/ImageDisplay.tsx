import React, { useState } from 'react';
import { View, Pressable, StyleSheet, Modal, useWindowDimensions, Platform } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';

interface ImageDisplayProps {
  imageUri: string;
  onRemove?: () => void;
  size?: number;
}

/**
 * Thumbnail that opens full screen on tap — a sigil has to be gazed at, not
 * squinted at. The viewer is a dark overlay with the image contained to the
 * screen; tap anywhere or the X to close.
 */
export default function ImageDisplay({
  imageUri,
  onRemove,
  size = 120,
}: ImageDisplayProps) {
  const [fullScreen, setFullScreen] = useState(false);
  const { width, height } = useWindowDimensions();

  const open = () => {
    Haptics.selectionAsync().catch(() => {});
    setFullScreen(true);
  };

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Pressable onPress={open} accessibilityRole="imagebutton" accessibilityLabel="View image full screen" style={{ flex: 1 }}>
        <Image
          source={{ uri: imageUri }}
          style={[styles.image, { width: size, height: size }]}
          contentFit="cover"
        />
      </Pressable>
      {onRemove && (
        <Pressable
          style={styles.removeButton}
          onPress={onRemove}
        >
          <MaterialIcons name="close" size={16} color={theme.background} />
        </Pressable>
      )}

      <Modal visible={fullScreen} transparent animationType="fade" onRequestClose={() => setFullScreen(false)}>
        <Pressable style={styles.viewerBackdrop} onPress={() => setFullScreen(false)}>
          <Image
            source={{ uri: imageUri }}
            style={{ width: width, height: height * 0.86 }}
            contentFit="contain"
          />
          <Pressable
            style={[styles.viewerClose, { top: Platform.OS === 'ios' ? 58 : 28 }]}
            onPress={() => setFullScreen(false)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close full screen image"
          >
            <MaterialIcons name="close" size={22} color="#F5D5E0" />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.surfaceLight,
    borderWidth: 1,
    borderColor: theme.border,
  },
  image: {
    flex: 1,
  },
  removeButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 3, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerClose: {
    position: 'absolute',
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
