import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { colors, palette, radius } from '../theme';

/**
 * Stylised route preview (like the reference map). Progress 0..1 moves the rider dot.
 * Replace with react-native-maps + live rider GPS once the Maps key is set.
 */
export function RouteMap({
  progress = 0.5,
  height = 200,
}: {
  progress?: number;
  height?: number;
}) {
  const pts = [
    [30, 160],
    [80, 110],
    [130, 140],
    [190, 70],
    [250, 100],
    [310, 40],
  ];
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  const seg = Math.min(pts.length - 2, Math.floor(progress * (pts.length - 1)));
  const t = progress * (pts.length - 1) - seg;
  const rider = [
    pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * t,
    pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * t,
  ];
  return (
    <View
      style={[styles.wrap, { height }]}
      accessibilityLabel="Route from partner to you"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 340 200"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient id="route" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={palette.mint400} />
            <Stop offset="1" stopColor={palette.violet400} />
          </LinearGradient>
        </Defs>
        {Array.from({ length: 9 }).map((_, i) => (
          <Path
            key={`h${i}`}
            d={`M0 ${i * 25 + 5} L340 ${i * 25 - 20}`}
            stroke="#22222E"
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: 12 }).map((_, i) => (
          <Path
            key={`v${i}`}
            d={`M${i * 32} 0 L${i * 32 + 30} 200`}
            stroke="#22222E"
            strokeWidth={1}
          />
        ))}
        <Path
          d={d}
          stroke="url(#route)"
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.35}
        />
        <Path
          d={
            pts
              .slice(0, seg + 1)
              .map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`)
              .join(' ') + ` L${rider[0]} ${rider[1]}`
          }
          stroke="url(#route)"
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={pts[0][0]} cy={pts[0][1]} r={10} fill={palette.violet500} />
        <Circle cx={pts[0][0]} cy={pts[0][1]} r={4} fill="#fff" />
        <Circle cx={pts[5][0]} cy={pts[5][1]} r={11} fill={palette.pink} />
        <Circle cx={pts[5][0]} cy={pts[5][1]} r={4} fill="#fff" />
        <Circle cx={rider[0]} cy={rider[1]} r={14} fill="#fff" opacity={0.2} />
        <Circle cx={rider[0]} cy={rider[1]} r={8} fill="#fff" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
});
