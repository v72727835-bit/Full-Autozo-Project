import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';
import { useLive } from '../services/live';
import { AppText } from './AppText';

/** Says plainly that the screen shows older information. */
export function OfflineBar() {
  const offline = useLive(s => s.offline);
  const insets = useSafeAreaInsets();
  if (!offline) return null;
  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) },
      ]}
      accessibilityLiveRegion="polite"
    >
      <AppText variant="smallStrong" color={colors.onSelected} align="center">
        No internet. You are seeing what we had last.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.selected,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
