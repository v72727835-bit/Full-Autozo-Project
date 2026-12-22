import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { colors, layout, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon, IconName } from './Icon';

type Variant = 'primary' | 'light' | 'accent' | 'outline' | 'ghost' | 'danger';

const look: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.go, fg: colors.onGo },
  light: { bg: colors.surface, fg: colors.text, border: colors.primary },
  accent: { bg: colors.partner, fg: colors.onPartner },
  outline: { bg: 'transparent', fg: colors.text, border: colors.border },
  ghost: { bg: 'transparent', fg: colors.link },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName | string;
  iconRight?: IconName | string;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth = true,
  style,
  accessibilityHint,
}: Props) {
  const l = look[variant];
  const h = size === 'lg' ? 54 : size === 'md' ? 48 : 38;
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      hitSlop={size === 'sm' ? 6 : 0}
      style={({ pressed }) => [
        styles.base,
        {
          height: h,
          minHeight: size === 'sm' ? 38 : layout.minTouch,
          backgroundColor:
            pressed && variant === 'primary' ? colors.goPressed : l.bg,
          borderColor: l.border ?? 'transparent',
          borderWidth: l.border ? 1 : 0,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          opacity: disabled ? 0.4 : pressed && variant !== 'primary' ? 0.7 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={l.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? (
            <Icon name={icon} size={size === 'sm' ? 16 : 20} color={l.fg} />
          ) : null}
          <AppText
            variant={size === 'sm' ? 'smallStrong' : 'bodyStrong'}
            color={l.fg}
            numberOfLines={1}
          >
            {title}
          </AppText>
          {iconRight ? (
            <Icon
              name={iconRight}
              size={size === 'sm' ? 16 : 20}
              color={l.fg}
            />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
