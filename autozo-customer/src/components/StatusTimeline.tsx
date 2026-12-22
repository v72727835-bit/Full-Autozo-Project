import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  CategoryId,
  OrderEvent,
  OrderStatus,
  PaymentMethod,
} from '../types/models';
import { colors, pathColor, spacing } from '../theme';
import { STATUS_FLOW, statusLabelFor } from '../services/marketplace.service';
import { formatDateTime } from '../utils/format';
import { AppText } from './AppText';
import { Gradient } from './Gradient';
import { Arrowhead } from './StatusMark';

/** The logo's path drawn downwards. It is coloured as far as the booking has got, and ends in the arrowhead. */
export function StatusTimeline({
  status,
  timeline,
  categoryId,
  payment,
}: {
  status: OrderStatus;
  timeline: OrderEvent[];
  categoryId: CategoryId;
  payment?: PaymentMethod;
}) {
  if (status === 'Cancelled') {
    return (
      <View style={styles.row}>
        <View style={styles.cancelled}>
          <Arrowhead color={colors.danger} size={14} />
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
            accessibilityLabel={`${statusLabelFor(s, categoryId, payment)} ${
              done ? 'done' : current ? 'current step' : 'upcoming'
            }`}
          >
            <View style={styles.rail}>
              {!last ? (
                <View style={styles.line}>
                  {done ? (
                    <Gradient
                      angle="vertical"
                      colors={[
                        pathColor(i / (steps.length - 1)),
                        pathColor((i + 1) / (steps.length - 1)),
                      ]}
                    />
                  ) : null}
                </View>
              ) : null}
              {current ? (
                <View style={styles.head}>
                  <Arrowhead
                    down
                    size={20}
                    color={pathColor(i / (steps.length - 1))}
                  />
                </View>
              ) : (
                <View style={[styles.dot, done && styles.dotDone]} />
              )}
            </View>
            <View style={styles.text}>
              <AppText
                variant={current ? 'bodyStrong' : 'body'}
                color={done || current ? colors.text : colors.textMuted}
              >
                {statusLabelFor(s, categoryId, payment)}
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
  rail: { alignItems: 'center', alignSelf: 'stretch', width: 24 },
  cancelled: { width: 24, height: 23, justifyContent: 'center' },
  line: {
    position: 'absolute',
    top: 11,
    bottom: -13,
    width: 6,
    backgroundColor: colors.divider,
    overflow: 'hidden',
  },
  dot: {
    marginTop: 7,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.border,
  },
  dotDone: {
    width: 4,
    height: 4,
    marginTop: 9,
    backgroundColor: colors.surface,
  },
  head: { backgroundColor: colors.surface, paddingVertical: 1 },
  text: { flex: 1, paddingBottom: spacing.lg, marginTop: 1 },
});
