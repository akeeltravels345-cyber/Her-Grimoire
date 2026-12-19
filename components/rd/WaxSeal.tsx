import React from 'react';
import Svg, { Path, Circle, Defs, RadialGradient, Stop, Text as SvgText, TextPath } from 'react-native-svg';
import { F } from './index';

let n = 0;
/** A deep red wax seal stamped GRANTED around a star. */
export default function WaxSeal({ size = 104 }: { size?: number }) {
  const id = React.useRef(`seal${++n}`).current;
  return (
    <Svg width={size} height={size} viewBox="0 0 104 104">
      <Defs>
        <RadialGradient id={`${id}w`} cx="40%" cy="35%" r="70%">
          <Stop offset="0" stopColor="#B8475E" />
          <Stop offset="0.6" stopColor="#8A2440" />
          <Stop offset="1" stopColor="#5A1228" />
        </RadialGradient>
        <Path id={`${id}r`} d="M52 52 m-32 0 a32 32 0 1 1 64 0 a32 32 0 1 1 -64 0" />
      </Defs>
      <Path d="M52 4 C62 6 66 2 74 8 C82 12 90 12 94 22 C98 30 102 34 100 44 C99 54 104 60 98 70 C94 78 94 86 84 92 C76 98 70 102 60 100 C50 99 44 104 34 98 C26 94 18 94 12 84 C6 76 2 70 4 60 C5 50 0 44 6 34 C10 26 10 18 20 12 C28 6 34 2 44 4 Z" fill={`url(#${id}w)`} />
      <Circle cx={52} cy={52} r={38} fill="none" stroke="rgba(255,210,210,0.28)" strokeWidth={1.2} />
      <SvgText fontFamily={F.displaySemi} fontSize={10.5} letterSpacing={3} fill="rgba(255,226,226,0.85)">
        <TextPath href={`#${id}r`} startOffset="0">GRANTED ✦ GRANTED ✦</TextPath>
      </SvgText>
      <Path transform="translate(52 52) scale(2.1)" d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill="#F7D9D9" opacity={0.9} />
    </Svg>
  );
}
