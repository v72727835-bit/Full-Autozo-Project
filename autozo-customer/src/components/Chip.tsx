import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: string;
  tint?: string;
  size?: 'md' | 'sm';
};

/** Pill tag. Selected = white pill with dark text (like the reference), otherwise subtle outline. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  tint,
  size = 'md',
}: Props) {
  const bg = selected ? colors.light : tint ? tint : colors.surfaceAlt;
  const fg = selected || tint ? colors.textOnLight : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        size === 'sm' && styles.sm,
        { backgroundColor: bg, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {icon ? (
        <Icon name={icon} size={size === 'sm' ? 13 : 16} color={fg} />
      ) : null}
      <AppText
        variant={size === 'sm' ? 'caption' : 'smallStrong'}
        color={fg}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
  },
  sm: { height: 26, paddingHorizontal: spacing.md },
});
