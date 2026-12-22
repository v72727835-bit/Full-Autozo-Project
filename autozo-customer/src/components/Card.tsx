import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing } from '../theme';

type Props = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'alt' | 'light' | 'outline';
  accessibilityLabel?: string;
};

export function Card({
  children,
  onPress,
  style,
  tone = 'surface',
  accessibilityLabel,
}: Props) {
  const bg = tone === 'outline' ? 'transparent' : colors.surface;
  const base = [
    styles.card,
    { backgroundColor: bg },
    tone === 'outline' && styles.outline,
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, overflow: 'hidden' },
  pressed: { backgroundColor: colors.surfaceRaised },
  outline: { borderWidth: 1, borderColor: colors.border },
});
