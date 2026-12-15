import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CategoryId, OrderEvent, OrderStatus } from '../types/models';
import { colors, spacing } from '../theme';
import { STATUS_FLOW, statusLabelFor } from '../services/marketplace.service';
import { formatDateTime } from '../utils/format';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** Vertical status steps: Received → Accepted → Payment → Processing → On the way → Completed → Closed. */
export function StatusTimeline({
  status,
  timeline,
  categoryId,
}: {
  status: OrderStatus;
  timeline: OrderEvent[];
  categoryId: CategoryId;
}) {
  if (status === 'Cancelled') {
    return (
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: colors.danger }]}>
          <Icon name="close" size={14} color={colors.bg} />
        </View>
        <AppText variant="bodyStrong" color={colors.danger}>
          Booking cancelled
        </AppText>
      </View>
    );
  }
  const steps = STATUS_FLOW.filter(
    s => s !== 'PaymentPending' || status === 'PaymentPending',
  );
  const currentIdx = steps.indexOf(
    status === 'PaymentPending' ? 'PaymentPending' : status,
  );
  return (
    <View>
      {steps.map((s, i) => {
        const done = i < currentIdx || status === 'Closed';
        const current = i === currentIdx && status !== 'Closed';
        const at = timeline.find(e => e.status === s)?.at;
        const last = i === steps.length - 1;
        return (
          <View
            key={s}
            style={styles.row}
            accessibilityLabel={`${statusLabelFor(s, categoryId)} ${
              done ? 'done' : current ? 'current step' : 'upcoming'
            }`}
          >
            <View style={styles.rail}>
              <View
                style={[
                  styles.dot,
                  done && styles.dotDone,
                  current && styles.dotCurrent,
                ]}
              >
                {done ? (
                  <Icon name="checkmark" size={14} color={colors.bg} />
                ) : current ? (
                  <View style={styles.pulse} />
                ) : null}
              </View>
              {!last ? (
                <View style={[styles.line, done && styles.lineDone]} />
              ) : null}
            </View>
            <View style={styles.text}>
              <AppText
                variant={current ? 'bodyStrong' : 'body'}
                color={done || current ? colors.text : colors.textMuted}
              >
                {statusLabelFor(s, categoryId)}
              </AppText>
              {at && (done || current) ? (
                <AppText variant="small" color={colors.textSecondary}>
                  {formatDateTime(at)}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  rail: { alignItems: 'center', width: 24 },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.success, borderColor: colors.success },
  dotCurrent: { borderColor: colors.primary },
  pulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  line: { width: 2, flex: 1, minHeight: 26, backgroundColor: colors.border },
  lineDone: { backgroundColor: colors.success },
  text: { flex: 1, paddingBottom: spacing.lg, marginTop: 1 },
});
