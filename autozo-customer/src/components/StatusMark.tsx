import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { spacing } from '../theme';
import { AppText } from './AppText';

/** The arrowhead from the logo, in a status colour. */
export function Arrowhead({
  color,
  size = 10,
  down,
}: {
  color: string;
  size?: number;
  down?: boolean;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 10 10"
      style={down ? [styles.down] : undefined}
    >
      <Path d="M0 0H4.5L10 5 4.5 10H0L5 5Z" fill={color} />
    </Svg>
  );
}

/** Status as an arrowhead plus plain words. */
export function StatusMark({
  label,
  color,
  mark,
}: {
  label: string;
  color: string;
  mark: string;
}) {
  return (
    <View style={styles.row}>
      <Arrowhead color={mark} />
      <AppText variant="smallStrong" color={color}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: 22,
  },
  down: { transform: [{ rotate: '90deg' }] },
});
