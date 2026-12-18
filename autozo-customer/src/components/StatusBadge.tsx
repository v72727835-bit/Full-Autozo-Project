import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CategoryId, OrderStatus } from '../types/models';
import { colors, radius, spacing } from '../theme';
import { STATUS_LABEL, statusLabelFor } from '../services/marketplace.service';
import { AppText } from './AppText';

export const statusTone = (s: OrderStatus | 'Quote' | 'Reminder') => {
  switch (s) {
    case 'Completed':
    case 'Closed':
    case 'Paid':
      return { fg: colors.success, bg: colors.successSoft };
    case 'PaymentPending':
    case 'Reminder':
      return { fg: colors.warning, bg: colors.warningSoft };
    case 'Cancelled':
      return { fg: colors.danger, bg: colors.dangerSoft };
    case 'Quote':
      return { fg: colors.violet, bg: colors.primarySoft };
    default:
      return { fg: colors.info, bg: colors.infoSoft };
  }
};

export function StatusBadge({
  status,
  categoryId,
}: {
  status: OrderStatus;
  categoryId?: CategoryId;
}) {
  const t = statusTone(status);
  const label = categoryId
    ? statusLabelFor(status, categoryId)
    : STATUS_LABEL[status];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <View style={[styles.dot, { backgroundColor: t.fg }]} />
      <AppText variant="smallStrong" color={t.fg}>
        {label}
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
