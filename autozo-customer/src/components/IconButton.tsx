import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';
import { Icon, IconName } from './Icon';
import { AppText } from './AppText';

type Props = {
  icon: IconName | string;
  onPress?: () => void;
  label: string;
  variant?: 'surface' | 'light' | 'dark';
  size?: number;
  badge?: number;
};

/** Square rounded icon button, like the white search button in the reference. */
export function IconButton({
  icon,
  onPress,
  label,
  variant = 'surface',
  size = 48,
  badge,
}: Props) {
  const bg =
    variant === 'light'
      ? colors.light
      : variant === 'dark'
      ? colors.bg
      : colors.surfaceAlt;
  const fg = variant === 'light' ? colors.textOnLight : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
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
      {badge ? (
        <View style={styles.badge}>
          <AppText variant="caption" color={colors.onPrimary}>
            {badge > 9 ? '9+' : badge}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
});
