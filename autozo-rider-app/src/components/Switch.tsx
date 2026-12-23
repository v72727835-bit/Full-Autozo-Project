import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { useT } from '../i18n';

type Props = {
  value: boolean;
  onChange: (v: boolean) => void;
  /** Already in the chosen language when it holds names or amounts. */
  label: string;
  busy?: boolean;
  disabled?: boolean;
  /** White text for the black header, with the label first. */
  onInk?: boolean;
};

export function Switch({
  value,
  onChange,
  label,
  busy,
  disabled,
  onInk,
}: Props) {
  const text = (
    <AppText
      variant={onInk ? 'bodyStrong' : 'body'}
      color={onInk ? colors.onSelected : colors.text}
      style={onInk ? undefined : styles.label}
    >
      {label}
    </AppText>
  );
  const t = useT();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t(label)}
      accessibilityState={{ checked: value, disabled: !!disabled, busy }}
      disabled={disabled || busy}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[styles.row, disabled && styles.disabled]}
    >
      {onInk ? text : null}
      <View
        style={[
          styles.track,
          { backgroundColor: value ? colors.success : colors.textMuted },
        ]}
      >
        <View style={[styles.thumb, value && styles.on]}>
          {busy ? <ActivityIndicator size={16} color={colors.text} /> : null}
        </View>
      </View>
      {onInk ? null : text}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
  },
  disabled: { opacity: 0.6 },
  label: { flex: 1 },
  track: {
    width: 52,
    height: 30,
    borderRadius: radius.pill,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { alignSelf: 'flex-end' },
});
