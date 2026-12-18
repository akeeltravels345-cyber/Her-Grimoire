import React from 'react';
import { View, Image } from 'react-native';

interface PlanetVisualProps {
  planetKey: string;
  size: number;
  showGlow?: boolean;
}

// Painted planets from the redesign canvas. Each image is 2x the planet's
// diameter so its soft glow (and Saturn's rings) can spill past the body;
// every edge fades to transparent, so nothing ever shows a cut-off box.
const PLAIN: Record<string, any> = {
  sun: require('../assets/images/planets/sun.png'),
  moon: require('../assets/images/planets/moon.png'),
  mars: require('../assets/images/planets/mars.png'),
  mercury: require('../assets/images/planets/mercury.png'),
  jupiter: require('../assets/images/planets/jupiter.png'),
  venus: require('../assets/images/planets/venus.png'),
  saturn: require('../assets/images/planets/saturn.png'),
};

const GLOW: Record<string, any> = {
  sun: require('../assets/images/planets/sun-glow.png'),
  moon: require('../assets/images/planets/moon-glow.png'),
  mars: require('../assets/images/planets/mars-glow.png'),
  mercury: require('../assets/images/planets/mercury-glow.png'),
  jupiter: require('../assets/images/planets/jupiter-glow.png'),
  venus: require('../assets/images/planets/venus-glow.png'),
  saturn: require('../assets/images/planets/saturn-glow.png'),
};

export default function PlanetVisual({ planetKey, size, showGlow = true }: PlanetVisualProps) {
  const key = PLAIN[planetKey] ? planetKey : 'moon';
  // Saturn's rings reach past the body, so it takes a wider slot (as on the canvas).
  const w = key === 'saturn' ? size * 1.9 : size;
  const img = size * 2;
  return (
    <View pointerEvents="none" style={{ width: w, height: size }}>
      <Image
        source={(showGlow ? GLOW : PLAIN)[key]}
        resizeMode="contain"
        style={{ position: 'absolute', width: img, height: img, left: (w - img) / 2, top: (size - img) / 2 }}
      />
    </View>
  );
}
