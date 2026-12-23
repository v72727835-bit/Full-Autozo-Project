import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { useStore } from '../store';
import { AppText } from './AppText';

/** Under the header. Says plainly that the page shows older information. */
export function OfflineBar() {
  const offline = useStore(s => s.offline);
  if (!offline) return null;
  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <AppText variant="smallStrong" color={colors.warning} align="center">
        No internet. You are seeing what we had last.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.warningSoft,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
