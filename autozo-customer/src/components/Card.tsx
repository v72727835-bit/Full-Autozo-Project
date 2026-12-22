import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing } from '../theme';
import { Gradient } from './Gradient';

type Props = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'alt' | 'light' | 'outline';
  gradient?: string[];
  accessibilityLabel?: string;
};

export function Card({
  children,
  onPress,
  style,
  tone = 'surface',
  gradient,
  accessibilityLabel,
}: Props) {
  const bg =
    tone === 'alt'
      ? colors.surfaceAlt
      : tone === 'light'
      ? colors.light
      : tone === 'outline'
      ? 'transparent'
      : colors.surface;
  const base = [
    styles.card,
    { backgroundColor: gradient ? undefined : bg },
    tone === 'outline' && styles.outline,
    style,
  ];
  const body = (
    <>
      {gradient ? <Gradient colors={gradient} angle="diagonal" /> : null}
      {children}
    </>
  );
  if (!onPress) return <View style={base}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        base,
        {
          opacity: pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, overflow: 'hidden' },
  outline: { borderWidth: 1, borderColor: colors.border },
});
