import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

let seq = 0;

/** Absolutely-filled gradient background. Place inside a view with overflow hidden + borderRadius. */
export function Gradient({
  colors,
  angle = 'horizontal',
}: {
  colors: string[];
  angle?: 'horizontal' | 'vertical' | 'diagonal';
}) {
  const id = React.useMemo(() => `g${++seq}`, []);
  const end =
    angle === 'horizontal'
      ? { x2: '1', y2: '0' }
      : angle === 'vertical'
      ? { x2: '0', y2: '1' }
      : { x2: '1', y2: '1' };
  return (
    <Svg
      style={[StyleSheet.absoluteFill]}
      width="100%"
      height="100%"
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" {...end}>
          {colors.map((c, i) => (
            <Stop
              key={c + i}
              offset={String(i / Math.max(1, colors.length - 1))}
              stopColor={c}
            />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
