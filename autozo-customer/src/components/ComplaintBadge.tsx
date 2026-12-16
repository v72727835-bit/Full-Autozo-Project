import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ComplaintStatus } from '../types/models';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';

export const COMPLAINT_LABEL: Record<ComplaintStatus, string> = {
  Open: 'Open',
  InReview: 'In review',
  Resolved: 'Resolved',
};

export function ComplaintBadge({ status }: { status: ComplaintStatus }) {
  const tone =
    status === 'Resolved'
      ? { fg: colors.success, bg: colors.successSoft }
      : status === 'InReview'
      ? { fg: colors.info, bg: colors.infoSoft }
      : { fg: colors.warning, bg: colors.warningSoft };
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <View style={[styles.dot, { backgroundColor: tone.fg }]} />
      <AppText variant="smallStrong" color={tone.fg}>
        {COMPLAINT_LABEL[status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    height: 28,
    borderRadius: radius.pill,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
