import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { useT } from '../i18n';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: string;
  tint?: string;
  size?: 'md' | 'sm';
};

/** Choice tag. Selected is ink with white text, otherwise white with a thin line. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  tint,
  size = 'md',
}: Props) {
  const bg = selected ? colors.selected : tint ? tint : colors.surface;
  const fg = selected ? colors.onSelected : colors.text;
  const t = useT();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      accessibilityLabel={t(label)}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        size === 'sm' && styles.sm,
        {
          backgroundColor: bg,
          borderColor: selected ? colors.selected : colors.border,
          opacity: pressed ? 0.7 : 1,
        },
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
    height: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  sm: { height: 32, paddingHorizontal: spacing.md },
});
