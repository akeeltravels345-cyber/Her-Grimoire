import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Circle, Ellipse, Path, Rect, Defs, RadialGradient, Stop, ClipPath, G, Line,
} from 'react-native-svg';

interface PlanetVisualProps {
  planetKey: string;
  size: number;
  showGlow?: boolean;
}

// Each day-ruler drawn as vector art in a 100x100 viewBox, body r=40 at (50,50).
// Saturn alone uses a 180x100 viewBox so the rings have room.

const GLOWS: Record<string, string> = {
  sun: 'rgba(255,200,60,0.4)',
  moon: 'rgba(220,215,230,0.25)',
  mars: 'rgba(220,80,60,0.3)',
  mercury: 'rgba(150,120,210,0.25)',
  jupiter: 'rgba(220,180,110,0.3)',
  venus: 'rgba(245,190,130,0.3)',
  saturn: 'rgba(210,190,140,0.3)',
};

function Shade({ uid }: { uid: string }) {
  // Limb darkening: a dark disc nudged to the lower right, clipped to the body.
  return <Circle cx={62} cy={61} r={40} fill="#1A0D30" opacity={0.26} clipPath={`url(#body-${uid})`} />;
}

function Rim() {
  return <Circle cx={50} cy={50} r={40} fill="none" stroke="#E8C88A" strokeOpacity={0.28} strokeWidth={1.2} />;
}

function PlanetArt({ planetKey, uid }: { planetKey: string; uid: string }) {
  switch (planetKey) {
    case 'sun':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="40%" cy="35%" r="80%">
              <Stop offset="0%" stopColor="#FFF4C8" />
              <Stop offset="55%" stopColor="#FFC040" />
              <Stop offset="100%" stopColor="#E88A14" />
            </RadialGradient>
          </Defs>
          <G stroke="#FFC860" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round">
            <Line x1={50} y1={3} x2={50} y2={10} />
            <Line x1={50} y1={97} x2={50} y2={90} />
            <Line x1={3} y1={50} x2={10} y2={50} />
            <Line x1={97} y1={50} x2={90} y2={50} />
            <Line x1={17} y1={17} x2={22} y2={22} />
            <Line x1={83} y1={17} x2={78} y2={22} />
            <Line x1={17} y1={83} x2={22} y2={78} />
            <Line x1={83} y1={83} x2={78} y2={78} />
          </G>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <Circle cx={38} cy={40} r={7} fill="#FFF8DC" opacity={0.5} />
          <Circle cx={60} cy={62} r={5} fill="#D87818" opacity={0.4} />
          <Circle cx={66} cy={38} r={3} fill="#D87818" opacity={0.3} />
          <Circle cx={50} cy={50} r={40} fill="none" stroke="#FFE9A8" strokeOpacity={0.5} strokeWidth={1.2} />
        </G>
      );
    case 'moon':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="38%" cy="32%" r="80%">
              <Stop offset="0%" stopColor="#FBF7EC" />
              <Stop offset="60%" stopColor="#DDD4C0" />
              <Stop offset="100%" stopColor="#ACA08A" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <G clipPath={`url(#body-${uid})`}>
            <Circle cx={40} cy={36} r={9} fill="#C2B49A" opacity={0.8} />
            <Circle cx={42} cy={38} r={5.5} fill="#B2A289" opacity={0.8} />
            <Circle cx={62} cy={56} r={7} fill="#C2B49A" opacity={0.7} />
            <Circle cx={52} cy={70} r={4.5} fill="#BBAD93" opacity={0.7} />
            <Circle cx={68} cy={34} r={3.5} fill="#BBAD93" opacity={0.6} />
            <Circle cx={30} cy={58} r={4} fill="#C2B49A" opacity={0.55} />
          </G>
          <Shade uid={uid} />
          <Rim />
        </G>
      );
    case 'mars':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="38%" cy="32%" r="85%">
              <Stop offset="0%" stopColor="#F08868" />
              <Stop offset="60%" stopColor="#C84A32" />
              <Stop offset="100%" stopColor="#8A2A18" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <G clipPath={`url(#body-${uid})`}>
            <Ellipse cx={50} cy={13} rx={20} ry={8} fill="#F2E8DC" opacity={0.75} />
            <Path d="M 26 52 Q 42 44 58 52 Q 70 58 78 52 L 78 66 Q 56 74 30 64 Z" fill="#7A2412" opacity={0.5} />
            <Circle cx={36} cy={38} r={4} fill="#9A3620" opacity={0.6} />
            <Circle cx={64} cy={70} r={5} fill="#9A3620" opacity={0.5} />
          </G>
          <Shade uid={uid} />
          <Rim />
        </G>
      );
    case 'mercury':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="38%" cy="32%" r="85%">
              <Stop offset="0%" stopColor="#C4BCD8" />
              <Stop offset="60%" stopColor="#938AAC" />
              <Stop offset="100%" stopColor="#5E5478" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <G clipPath={`url(#body-${uid})`}>
            <Circle cx={40} cy={36} r={8} fill="#746A90" opacity={0.7} />
            <Circle cx={41} cy={37} r={4.5} fill="#655C80" opacity={0.8} />
            <Circle cx={62} cy={54} r={6} fill="#746A90" opacity={0.6} />
            <Circle cx={48} cy={68} r={4} fill="#6E6488" opacity={0.6} />
            <Circle cx={66} cy={32} r={3} fill="#6E6488" opacity={0.5} />
            <Circle cx={28} cy={54} r={3.5} fill="#746A90" opacity={0.5} />
          </G>
          <Shade uid={uid} />
          <Rim />
        </G>
      );
    case 'jupiter':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="35%" cy="30%" r="85%">
              <Stop offset="0%" stopColor="#F0D9A8" />
              <Stop offset="100%" stopColor="#A87444" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <G clipPath={`url(#body-${uid})`}>
            <Rect x={8} y={22} width={84} height={8} fill="#C89060" opacity={0.75} />
            <Rect x={8} y={36} width={84} height={6} fill="#E8CFA0" opacity={0.6} />
            <Rect x={8} y={46} width={84} height={10} fill="#B5784A" opacity={0.7} />
            <Rect x={8} y={62} width={84} height={7} fill="#D9B684" opacity={0.6} />
            <Rect x={8} y={74} width={84} height={7} fill="#A86E42" opacity={0.6} />
            <Ellipse cx={63} cy={60} rx={10} ry={6} fill="#C45A38" />
            <Ellipse cx={63} cy={60} rx={5.5} ry={3.3} fill="#E07A50" />
          </G>
          <Shade uid={uid} />
          <Rim />
        </G>
      );
    case 'venus':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="38%" cy="32%" r="85%">
              <Stop offset="0%" stopColor="#FFE8C4" />
              <Stop offset="60%" stopColor="#F0BE8C" />
              <Stop offset="100%" stopColor="#C8865A" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <G clipPath={`url(#body-${uid})`}>
            <Path d="M 6 34 Q 34 24 56 34 Q 78 44 96 36" stroke="#FFF2DC" strokeOpacity={0.5} strokeWidth={6} fill="none" />
            <Path d="M 4 56 Q 30 48 54 58 Q 76 66 98 58" stroke="#D89A68" strokeOpacity={0.45} strokeWidth={7} fill="none" />
            <Path d="M 10 76 Q 36 68 60 76 Q 78 82 94 76" stroke="#FFF2DC" strokeOpacity={0.35} strokeWidth={5} fill="none" />
          </G>
          <Shade uid={uid} />
          <Rim />
        </G>
      );
    case 'saturn':
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="35%" cy="30%" r="85%">
              <Stop offset="0%" stopColor="#F0E2B8" />
              <Stop offset="100%" stopColor="#A89060" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <G clipPath={`url(#body-${uid})`}>
            <Rect x={8} y={26} width={84} height={7} fill="#C0A878" opacity={0.5} />
            <Rect x={8} y={44} width={84} height={9} fill="#B89860" opacity={0.45} />
            <Rect x={8} y={64} width={84} height={7} fill="#C8B080" opacity={0.4} />
          </G>
          <Shade uid={uid} />
          <Rim />
        </G>
      );
    default:
      return (
        <G>
          <Defs>
            <RadialGradient id={`g-${uid}`} cx="38%" cy="32%" r="85%">
              <Stop offset="0%" stopColor="#C4BCD8" />
              <Stop offset="100%" stopColor="#5E5478" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} fill={`url(#g-${uid})`} />
          <Shade uid={uid} />
          <Rim />
        </G>
      );
  }
}

function SaturnArt({ uid }: { uid: string }) {
  // 180x100 viewBox, body r=36 at (90,50), rings tilted.
  return (
    <Svg width="100%" height="100%" viewBox="0 0 180 100">
      <Defs>
        <RadialGradient id={`g-${uid}`} cx="35%" cy="30%" r="85%">
          <Stop offset="0%" stopColor="#F0E2B8" />
          <Stop offset="100%" stopColor="#A89060" />
        </RadialGradient>
        <ClipPath id={`body-${uid}`}>
          <Circle cx={90} cy={50} r={36} />
        </ClipPath>
        <ClipPath id={`lower-${uid}`}>
          <Rect x={0} y={50} width={180} height={50} />
        </ClipPath>
      </Defs>
      <G transform="rotate(-16 90 50)">
        <Ellipse cx={90} cy={50} rx={74} ry={16} fill="none" stroke="#D8C494" strokeOpacity={0.5} strokeWidth={5} />
        <Ellipse cx={90} cy={50} rx={62} ry={12.5} fill="none" stroke="#B8A070" strokeOpacity={0.4} strokeWidth={3} />
      </G>
      <Circle cx={90} cy={50} r={36} fill={`url(#g-${uid})`} />
      <G clipPath={`url(#body-${uid})`}>
        <Rect x={50} y={28} width={80} height={6} fill="#C0A878" opacity={0.5} />
        <Rect x={50} y={44} width={80} height={8} fill="#B89860" opacity={0.45} />
        <Rect x={50} y={62} width={80} height={6} fill="#C8B080" opacity={0.4} />
        <Circle cx={101} cy={60} r={36} fill="#1A0D30" opacity={0.26} />
      </G>
      <G clipPath={`url(#lower-${uid})`} transform="rotate(-16 90 50)">
        <Ellipse cx={90} cy={50} rx={74} ry={16} fill="none" stroke="#E2D0A2" strokeOpacity={0.65} strokeWidth={5} />
        <Ellipse cx={90} cy={50} rx={62} ry={12.5} fill="none" stroke="#C4AC7C" strokeOpacity={0.5} strokeWidth={3} />
      </G>
      <Circle cx={90} cy={50} r={36} fill="none" stroke="#E8C88A" strokeOpacity={0.28} strokeWidth={1.2} />
    </Svg>
  );
}

let uidCounter = 0;

export default function PlanetVisual({ planetKey, size, showGlow = true }: PlanetVisualProps) {
  const uid = React.useRef(`p${planetKey}${++uidCounter}`).current;
  const isSaturn = planetKey === 'saturn';
  const showRing = isSaturn && size >= 28;

  const containerW = showRing ? size * 1.9 : size;
  const containerH = showRing ? size * 1.1 : size;

  return (
    <View style={{ width: containerW, height: containerH, alignItems: 'center', justifyContent: 'center' }}>
      {showGlow ? (
        <View style={[styles.glow, {
          width: size * 1.35,
          height: size * 1.35,
          borderRadius: size * 0.675,
          backgroundColor: GLOWS[planetKey] || 'rgba(160,150,180,0.2)',
          shadowColor: GLOWS[planetKey] || '#9088A8',
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.4,
          shadowRadius: size * 0.3,
          elevation: 0,
        }]} />
      ) : null}

      {showRing ? (
        <SaturnArt uid={uid} />
      ) : (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <ClipPath id={`body-${uid}`}>
              <Circle cx={50} cy={50} r={40} />
            </ClipPath>
          </Defs>
          <PlanetArt planetKey={planetKey} uid={uid} />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
  },
});
