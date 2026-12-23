import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors, radius } from '../theme';
import { Icon, IconName } from './Icon';
import { useT } from '../i18n';

type Props = {
  icon: IconName | string;
  onPress?: () => void;
  label: string;
  variant?: 'surface' | 'light' | 'ink';
  size?: number;
};

/** Square icon button. `light` is the stronger one, `ink` sits on the black header. */
export function IconButton({
  icon,
  onPress,
  label,
  variant = 'surface',
  size = 48,
}: Props) {
  const bg =
    variant === 'light'
      ? colors.selected
      : variant === 'ink'
      ? colors.inkLift
      : colors.surface;
  const fg = variant !== 'surface' ? colors.onSelected : colors.text;
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.btn,
        {
          width: size,
          height: size,
          backgroundColor: bg,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Icon name={icon} size={size * 0.46} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
