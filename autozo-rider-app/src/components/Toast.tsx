import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, marks, radius, spacing } from '../theme';
import { useToast } from '../services/toast';
import { AppText } from './AppText';
import { Arrowhead } from './StatusMark';

/** Shown once at the top of the app; services/toast.ts fills it. */
export function Toast() {
  const { text, kind } = useToast();
  const { bottom } = useSafeAreaInsets();
  if (!text) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="assertive"
      style={[styles.box, { bottom: bottom + 96 }]}
    >
      <Arrowhead color={kind === 'ok' ? marks.success : marks.danger} />
      <AppText color={colors.onSelected} style={styles.text}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.inkLift,
    elevation: 6,
  },
  text: { flex: 1 },
});
