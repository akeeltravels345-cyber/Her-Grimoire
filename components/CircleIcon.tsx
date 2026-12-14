// Inline SVG icons for The Circle — taken from the design prototype, Feather-style
// 24px strokes. No icon font: nothing to fail on iOS, nothing to download.
import React from 'react';
import Svg, { Path, Circle, Line, Rect } from 'react-native-svg';

export type CircleIconName =
  | 'search' | 'tag' | 'bell' | 'shield' | 'chevron-up' | 'chat' | 'share' | 'arrow-left'
  | 'more' | 'close' | 'arrow-up' | 'pencil' | 'gear' | 'camera' | 'plus' | 'home' | 'flame'
  | 'calendar' | 'chevron-right' | 'check' | 'person' | 'flag' | 'block' | 'pin' | 'eye-off'
  | 'trash' | 'link' | 'question' | 'image' | 'hourglass' | 'play' | 'pause' | 'waves'
  | 'infinity' | 'leaf' | 'sparkle' | 'sync' | 'event';

interface Props { name: CircleIconName; size?: number; color?: string; strokeWidth?: number; style?: any }

export default function CircleIcon({ name, size = 20, color = '#8878A8', strokeWidth = 1.8, style }: Props) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const body = (() => {
    switch (name) {
      case 'search': return <><Circle cx="11" cy="11" r="7" {...p} /><Line x1="21" y1="21" x2="16.6" y2="16.6" {...p} /></>;
      case 'tag': return <><Path d="M20.6 12.6 12.4 20.8a2 2 0 0 1-2.8 0l-6.4-6.4a2 2 0 0 1 0-2.8L11.4 3.4a2 2 0 0 1 1.4-.6h6a2 2 0 0 1 2 2v6a2 2 0 0 1-.6 1.4z" {...p} /><Circle cx="16.5" cy="7.5" r="1.2" {...p} /></>;
      case 'bell': return <><Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" {...p} /><Path d="M13.7 21a2 2 0 0 1-3.4 0" {...p} /></>;
      case 'shield': return <Path d="M12 2 4 5v6c0 5 3.4 8.4 8 11 4.6-2.6 8-6 8-11V5l-8-3z" {...p} />;
      case 'chevron-up': return <Path d="M18 15l-6-6-6 6" {...p} />;
      case 'chat': return <Path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.4 8.4 0 0 1-3.9-.9L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5z" {...p} />;
      case 'share': return <><Path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" {...p} /><Path d="M16 6l-4-4-4 4" {...p} /><Path d="M12 2v14" {...p} /></>;
      case 'arrow-left': return <Path d="M19 12H5M12 19l-7-7 7-7" {...p} />;
      case 'more': return <><Circle cx="12" cy="12" r="1.5" fill={color} /><Circle cx="19" cy="12" r="1.5" fill={color} /><Circle cx="5" cy="12" r="1.5" fill={color} /></>;
      case 'close': return <Path d="M18 6 6 18M6 6l12 12" {...p} />;
      case 'arrow-up': return <Path d="M12 19V5M5 12l7-7 7 7" {...p} />;
      case 'pencil': return <><Path d="M12 20h9" {...p} /><Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" {...p} /></>;
      case 'gear': return <><Circle cx="12" cy="12" r="3" {...p} /><Path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.04H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.04-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.56 1.04H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z" {...p} /></>;
      case 'camera': return <><Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" {...p} /><Circle cx="12" cy="13" r="4" {...p} /></>;
      case 'plus': return <Path d="M12 5v14M5 12h14" {...p} />;
      case 'home': return <><Path d="M3 11l9-8 9 8" {...p} /><Path d="M5 10v10h14V10" {...p} /></>;
      case 'flame': return <Path d="M12 2s5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-5" {...p} />;
      case 'calendar':
      case 'event': return <><Rect x="4" y="5" width="16" height="16" rx="2" {...p} /><Path d="M4 10h16M8 3v4M16 3v4" {...p} /></>;
      case 'chevron-right': return <Path d="M9 18l6-6-6-6" {...p} />;
      case 'check': return <Path d="M20 6 9 17l-5-5" {...p} />;
      case 'person': return <><Circle cx="12" cy="8" r="4" {...p} /><Path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" {...p} /></>;
      case 'flag': return <><Path d="M4 22V4" {...p} /><Path d="M4 4h12l-2 4 2 4H4" {...p} /></>;
      case 'block': return <><Circle cx="12" cy="12" r="9" {...p} /><Path d="M5.6 5.6l12.8 12.8" {...p} /></>;
      case 'pin': return <><Path d="M12 17v5" {...p} /><Path d="M8 3h8l-1 7 3 3H6l3-3-1-7z" {...p} /></>;
      case 'eye-off': return <><Path d="M17.9 17.9A10 10 0 0 1 2 12s2-4 6-6" {...p} /><Path d="M9.9 4.2A10 10 0 0 1 22 12s-1 2-3 4" {...p} /><Path d="M3 3l18 18" {...p} /><Path d="M10 10a3 3 0 0 0 4 4" {...p} /></>;
      case 'trash': return <><Path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" {...p} /><Path d="M10 11v6M14 11v6" {...p} /></>;
      case 'link': return <><Path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" {...p} /><Path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" {...p} /></>;
      case 'question': return <><Circle cx="12" cy="12" r="9" {...p} /><Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7" {...p} /><Circle cx="12" cy="17" r=".6" fill={color} /></>;
      case 'image': return <><Rect x="3" y="4" width="18" height="16" rx="2" {...p} /><Circle cx="8.5" cy="9.5" r="1.5" {...p} /><Path d="M21 16l-5-5-8 8" {...p} /></>;
      case 'hourglass': return <><Path d="M6 2h12M6 22h12" {...p} /><Path d="M7 2c0 5 5 6 5 10s-5 5-5 10M17 2c0 5-5 6-5 10s5 5 5 10" {...p} /></>;
      case 'play': return <><Circle cx="12" cy="12" r="9" {...p} /><Path d="M10 8l6 4-6 4z" fill={color} stroke={color} strokeLinejoin="round" /></>;
      case 'pause': return <><Circle cx="12" cy="12" r="9" {...p} /><Path d="M10 8v8M14 8v8" {...p} /></>;
      case 'waves': return <><Path d="M2 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0" {...p} /><Path d="M2 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0" {...p} /><Path d="M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0" {...p} /></>;
      case 'infinity': return <Path d="M8.5 8.5C6 8.5 4 10 4 12s2 3.5 4.5 3.5S12 12 12 12s1-3.5 3.5-3.5S20 10 20 12s-2 3.5-4.5 3.5S12 12 12 12s-1 3.5-3.5 3.5" {...p} />;
      case 'leaf': return <><Path d="M4 20c0-8 6-14 16-16-2 10-8 16-16 16z" {...p} /><Path d="M4 20c4-4 8-8 12-12" {...p} /></>;
      case 'sparkle': return <Path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" {...p} />;
      case 'sync': return <><Path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" {...p} /><Path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" {...p} /><Path d="M3 21v-5h5M21 3v5h-5" {...p} /></>;
      default: return <Circle cx="12" cy="12" r="8" {...p} />;
    }
  })();
  return <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>{body}</Svg>;
}
