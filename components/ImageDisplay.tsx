import React, { useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import ImageViewer from './ImageViewer';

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

      <ImageViewer uri={imageUri} visible={fullScreen} onClose={() => setFullScreen(false)} />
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
});
