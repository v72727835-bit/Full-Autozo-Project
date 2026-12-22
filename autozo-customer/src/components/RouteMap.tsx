import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { colors, palette, pathStops, radius } from '../theme';

const PTS = [
  [34, 164],
  [92, 164],
  [92, 104],
  [176, 104],
  [214, 66],
  [304, 66],
];

const line = (pts: number[][]) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');

/**
 * Drawn street map with the way from partner to customer. Progress 0..1 moves the rider.
 * Replace with react-native-maps + live rider GPS once the Maps key is set.
 */
export function RouteMap({
  progress = 0.5,
  height = 200,
}: {
  progress?: number;
  height?: number;
}) {
  const seg = Math.min(PTS.length - 2, Math.floor(progress * (PTS.length - 1)));
  const t = progress * (PTS.length - 1) - seg;
  const rider = [
    PTS[seg][0] + (PTS[seg + 1][0] - PTS[seg][0]) * t,
    PTS[seg][1] + (PTS[seg + 1][1] - PTS[seg][1]) * t,
  ];
  const end = PTS[PTS.length - 1];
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
          <LinearGradient
            id="route"
            gradientUnits="userSpaceOnUse"
            x1={PTS[0][0]}
            y1="0"
            x2={end[0]}
            y2="0"
          >
            {pathStops.map((c, i) => (
              <Stop
                key={c}
                offset={String(i / (pathStops.length - 1))}
                stopColor={c}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="340" height="200" fill="#E1E5EC" />
        <Path d="M226 122h92v62h-92z" fill="#D3E6D6" />
        <Path d="M0 0h70v32L0 58z" fill="#CFDFF0" />
        <G stroke="#FFFFFF" strokeWidth={9} fill="none">
          <Path d="M0 164H340M92 0V200M0 104H176L214 66H340M176 104V200M214 66V0M262 66V122" />
        </G>
        <G stroke="#FFFFFF" strokeWidth={4} fill="none">
          <Path d="M0 134H92M46 104V200M134 104V164M92 60H190M134 0V104M176 134H226M300 66V0M214 30H340M226 122V200M318 122V200" />
        </G>
        <Path
          d={line(PTS)}
          stroke="#8D93A6"
          strokeWidth={5}
          fill="none"
          strokeLinejoin="round"
          strokeDasharray="2 7"
          strokeLinecap="round"
        />
        <Path
          d={line([...PTS.slice(0, seg + 1), rider])}
          stroke="url(#route)"
          strokeWidth={7}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Rect
          x={PTS[0][0] - 8}
          y={PTS[0][1] - 8}
          width={16}
          height={16}
          rx={3}
          fill={palette.ink}
        />
        <Path
          d={`M${end[0]} ${end[1] + 4}l-11-15a13.5 13.5 0 1 1 22 0z`}
          fill={palette.go}
        />
        <Circle cx={end[0]} cy={end[1] - 18} r={5} fill="#FFFFFF" />
        <Circle
          cx={rider[0]}
          cy={rider[1]}
          r={9}
          fill="#FFFFFF"
          stroke={palette.ink}
          strokeWidth={5}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
  },
});
