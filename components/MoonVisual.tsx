import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing } from 'react-native';
import Svg, {
  Circle, Path, Defs, RadialGradient, Stop, ClipPath, G, Line,
} from 'react-native-svg';

interface MoonVisualProps {
  phaseIndex: number;
  size: number;
}

// Drawn in a 130x130 viewBox: moon r=44 at (65,65), gold compass ring r=56,
// a few faint stars outside the ring. The phase shadow is a two-arc path:
// one arc of the moon's limb over the dark side, one elliptical terminator.

const CX = 65;
const CY = 65;
const R = 44;

function shadowPath(phaseIndex: number): string | null {
  const top = `${CX} ${CY - R}`;
  const bottom = `${CX} ${CY + R}`;
  const bulge = R * 0.72; // terminator semi-axis for crescent/gibbous
  switch (phaseIndex) {
    case 1: // waxing crescent: shadow left, bowing right past center
      return `M ${top} A ${R} ${R} 0 0 0 ${bottom} A ${bulge} ${R} 0 0 0 ${top} Z`;
    case 2: // first quarter: shadow is the left half
      return `M ${top} A ${R} ${R} 0 0 0 ${bottom} L ${top} Z`;
    case 3: // waxing gibbous: thin shadow left, bowing left
      return `M ${top} A ${R} ${R} 0 0 0 ${bottom} A ${bulge} ${R} 0 0 1 ${top} Z`;
    case 5: // waning gibbous: thin shadow right, bowing right
      return `M ${top} A ${R} ${R} 0 0 1 ${bottom} A ${bulge} ${R} 0 0 0 ${top} Z`;
    case 6: // last quarter: shadow is the right half
      return `M ${top} A ${R} ${R} 0 0 1 ${bottom} L ${top} Z`;
    case 7: // waning crescent: shadow right, bowing left past center
      return `M ${top} A ${R} ${R} 0 0 1 ${bottom} A ${bulge} ${R} 0 0 1 ${top} Z`;
    default:
      return null; // new (0) and full (4) have no partial shadow
  }
}

let uidCounter = 0;

export default function MoonVisual({ phaseIndex, size }: MoonVisualProps) {
  const uid = useRef(`m${++uidCounter}`).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const glowScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.8] });
  const glowAnimStyle = { transform: [{ scale: glowScale }], opacity: glowOpacity };

  const isNewMoon = phaseIndex === 0;
  const isFullMoon = phaseIndex === 4;

  const glowSize = size * 1.4;
  const svgSize = size * 1.32; // moon disc itself stays `size` (44/130 * 1.32 ≈ 0.45)

  const glowColor = isNewMoon
    ? 'rgba(160,150,180,0.08)'
    : isFullMoon
      ? 'rgba(248,216,90,0.32)'
      : 'rgba(245,210,90,0.18)';

  const shadow = shadowPath(phaseIndex);
  const showOrnament = size >= 36;

  return (
    <View style={{ width: glowSize, height: glowSize, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: glowSize,
            height: glowSize,
            borderRadius: glowSize / 2,
            backgroundColor: glowColor,
          },
          glowAnimStyle,
        ]}
      />

      <Svg width={svgSize} height={svgSize} viewBox="0 0 130 130">
        <Defs>
          <RadialGradient id={`surf-${uid}`} cx="38%" cy="32%" r="80%">
            <Stop offset="0%" stopColor="#FCE988" />
            <Stop offset="55%" stopColor="#F5CF52" />
            <Stop offset="100%" stopColor="#D09F2E" />
          </RadialGradient>
          <RadialGradient id={`dark-${uid}`} cx="40%" cy="35%" r="80%">
            <Stop offset="0%" stopColor="#4A5070" />
            <Stop offset="100%" stopColor="#32374E" />
          </RadialGradient>
          <ClipPath id={`disc-${uid}`}>
            <Circle cx={CX} cy={CY} r={R} />
          </ClipPath>
        </Defs>

        {showOrnament ? (
          <G>
            <Circle cx={CX} cy={CY} r={56} fill="none" stroke="#E8C88A" strokeOpacity={isNewMoon ? 0.22 : 0.4} strokeWidth={1} />
            <G stroke="#E8C88A" strokeOpacity={isNewMoon ? 0.3 : 0.55} strokeWidth={1}>
              <Line x1={CX} y1={CY - 56} x2={CX} y2={CY - 51} />
              <Line x1={CX + 56} y1={CY} x2={CX + 51} y2={CY} />
              <Line x1={CX} y1={CY + 56} x2={CX} y2={CY + 51} />
              <Line x1={CX - 56} y1={CY} x2={CX - 51} y2={CY} />
            </G>
            <Circle cx={CX + 36} cy={CY - 42} r={1.5} fill="#F5E6C8" opacity={0.9} />
            <Circle cx={CX - 44} cy={CY + 30} r={1.1} fill="#F5E6C8" opacity={0.7} />
            <Circle cx={CX + 47} cy={CY + 26} r={1} fill="#F5E6C8" opacity={0.55} />
          </G>
        ) : null}

        {isNewMoon ? (
          <G>
            <Circle cx={CX} cy={CY} r={R} fill={`url(#dark-${uid})`} />
            <G clipPath={`url(#disc-${uid})`}>
              <Circle cx={CX - 10} cy={CY - 14} r={8} fill="#404663" opacity={0.9} />
              <Circle cx={CX + 12} cy={CY + 8} r={6} fill="#404663" opacity={0.8} />
              <Circle cx={CX + 4} cy={CY + 24} r={4} fill="#444A68" opacity={0.8} />
            </G>
            <Circle cx={CX} cy={CY} r={R} fill="none" stroke="#C8BED2" strokeOpacity={0.25} strokeWidth={1} />
          </G>
        ) : (
          <G>
            <Circle cx={CX} cy={CY} r={R} fill={`url(#surf-${uid})`} />
            <G clipPath={`url(#disc-${uid})`}>
              <Circle cx={CX - 8} cy={CY - 12} r={8} fill="#E3B43E" opacity={0.9} />
              <Circle cx={CX - 6} cy={CY - 10} r={5} fill="#D2A435" opacity={0.95} />
              <Circle cx={CX + 12} cy={CY + 8} r={6} fill="#E3B43E" opacity={0.8} />
              <Circle cx={CX + 4} cy={CY + 24} r={4} fill="#DCAC38" opacity={0.8} />
              <Circle cx={CX + 20} cy={CY - 18} r={3} fill="#DCAC38" opacity={0.7} />
              <Circle cx={CX - 18} cy={CY + 14} r={3.5} fill="#E3B43E" opacity={0.6} />
              <Circle cx={CX - 26} cy={CY - 2} r={2.5} fill="#DCAC38" opacity={0.55} />
              {shadow ? (
                <G>
                  <Path d={shadow} fill="#3A3F58" opacity={0.97} />
                  <Path d={shadow} fill="none" stroke="#4A5070" strokeOpacity={0.6} strokeWidth={2.5} />
                </G>
              ) : null}
            </G>
            <Circle cx={CX} cy={CY} r={R} fill="none" stroke="#F8DC6E" strokeOpacity={0.35} strokeWidth={1} />
          </G>
        )}
      </Svg>
    </View>
  );
}
