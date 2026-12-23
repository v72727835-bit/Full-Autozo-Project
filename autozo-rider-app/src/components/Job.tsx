import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, marks, pathColor, radius, spacing } from '../theme';
import { JOB_FLOW } from '../types';
import type { DeliveryJob, FlowStep } from '../types';
import { useT } from '../i18n';
import {
  formatINR,
  formatDateTime,
  rideMins,
  timeAgo,
  timeLeft,
} from '../utils/format';
import {
  CATEGORY_NAME,
  markFor,
  statusName,
  STEP_LABEL,
} from '../utils/labels';
import { AppText } from './AppText';
import { Card } from './Card';
import { Gradient } from './Gradient';
import { Arrowhead, StatusMark } from './StatusMark';

export const Status = ({ value }: { value: string }) => (
  <StatusMark
    label={statusName(value)}
    color={colors.text}
    mark={markFor(value)}
  />
);

/** Counts down each second. After the time is over the job may go to another rider at any moment. */
export function OfferClock({ until }: { until: string }) {
  const t = useT();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = timeLeft(until, now);
  return (
    <AppText variant="smallStrong" color={colors.warning}>
      {left ? t('{time} left', { time: left }) : t('Still open')}
    </AppText>
  );
}

/** The shop, the way and the customer's area, used on every job. */
export function Route({ j }: { j: DeliveryJob }) {
  const t = useT();
  return (
    <View>
      <View style={styles.stop}>
        <View style={styles.rail}>
          <View style={styles.dot} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" translate={false}>
            {j.pickup.name}
          </AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {t('{area}, {km} km from you', {
              area: j.pickup.area,
              km: j.toPickupKm,
            })}
          </AppText>
        </View>
      </View>
      <View style={styles.stop}>
        <View style={styles.rail}>
          <View style={styles.line} />
        </View>
        <AppText
          variant="small"
          color={colors.textSecondary}
          style={styles.way}
        >
          {t('{km} km, about {min} min', {
            km: j.tripKm,
            min: rideMins(j.tripKm),
          })}
        </AppText>
      </View>
      <View style={styles.stop}>
        <View style={[styles.rail, styles.arrow]}>
          <Arrowhead color={marks.danger} size={14} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" translate={false}>
            {j.drop.area}
          </AppText>
          <AppText
            variant="small"
            color={colors.textSecondary}
            translate={false}
          >
            {j.status === 'Offered'
              ? j.drop.pincode
              : `${j.drop.pincode}, ${j.drop.name}`}
          </AppText>
        </View>
      </View>
    </View>
  );
}

export const itemNames = (j: DeliveryJob) =>
  j.items.map(i => (i.qty > 1 ? `${i.name} × ${i.qty}` : i.name)).join(', ');

/** Cash to collect and the old battery: what is different about this job. */
export function JobNotes({ j }: { j: DeliveryJob }) {
  const t = useT();
  return (
    <>
      {j.codAmount > 0 ? (
        <StatusMark
          label={t('Collect {amount} cash', { amount: formatINR(j.codAmount) })}
          color={colors.text}
          mark={marks.warning}
        />
      ) : null}
      {j.oldBatteryPickup ? (
        <StatusMark
          label="Bring the old battery back"
          color={colors.text}
          mark={marks.info}
        />
      ) : null}
    </>
  );
}

export function JobCard({
  j,
  onPress,
}: {
  j: DeliveryJob;
  onPress: () => void;
}) {
  const t = useT();
  const offer = j.status === 'Offered';
  return (
    <Card
      onPress={onPress}
      style={styles.card}
      accessibilityLabel={itemNames(j)}
    >
      <View style={styles.between}>
        <AppText variant="small" color={colors.textSecondary}>
          {CATEGORY_NAME[j.categoryId] ?? 'Delivery'}
        </AppText>
        {offer ? (
          <OfferClock until={j.offerExpiresAt} />
        ) : (
          <Status value={j.status} />
        )}
      </View>
      <View style={styles.between}>
        <AppText variant="h3" translate={false} style={styles.flex}>
          {itemNames(j)}
        </AppText>
        <AppText variant="h2">{formatINR(j.fee)}</AppText>
      </View>
      <Route j={j} />
      <JobNotes j={j} />
      {offer ? null : (
        <AppText variant="small" color={colors.textMuted}>
          {`${j.id}, ${timeAgo(t, j.deliveredAt ?? j.offeredAt)}`}
        </AppText>
      )}
    </Card>
  );
}

/** The logo's path, coloured as far as the delivery has got. */
export function Progress({ j }: { j: DeliveryJob }) {
  const t = useT();
  const at = JOB_FLOW.indexOf(j.status as FlowStep);
  if (at < 0) return null;
  const last = JOB_FLOW.length - 1;
  return (
    <View
      accessibilityLabel={t('Step {n} of {all}: {step}', {
        n: at + 1,
        all: JOB_FLOW.length,
        step: t(STEP_LABEL[j.status]),
      })}
    >
      <View style={styles.path}>
        {JOB_FLOW.map((s, i) => (
          <View key={s} style={styles.piece}>
            {i <= at ? (
              <Gradient
                colors={[
                  pathColor(i / (last + 1)),
                  pathColor((i + 1) / (last + 1)),
                ]}
              />
            ) : null}
          </View>
        ))}
      </View>
      <View style={styles.between}>
        <AppText variant="bodyStrong">{STEP_LABEL[j.status]}</AppText>
        {at < last ? (
          <AppText variant="small" color={colors.textSecondary}>
            {t('Next: {step}', { step: t(STEP_LABEL[JOB_FLOW[at + 1]]) })}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export function History({ j }: { j: DeliveryJob }) {
  return (
    <>
      {[...j.timeline].reverse().map((e, i) => (
        <View key={i} style={styles.event}>
          <Status value={e.status} />
          <AppText variant="small" color={colors.textSecondary}>
            {formatDateTime(e.at)}
          </AppText>
          {e.note ? <AppText variant="small">{e.note}</AppText> : null}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  stop: { flexDirection: 'row', gap: spacing.md },
  rail: { width: 16, alignItems: 'center' },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 4,
    borderColor: marks.success,
    marginTop: 4,
  },
  arrow: { paddingTop: 4 },
  line: { width: 2, flex: 1, backgroundColor: colors.border },
  way: { paddingVertical: spacing.sm },
  path: {
    flexDirection: 'row',
    gap: 3,
    height: 8,
    borderRadius: radius.sm,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  piece: { flex: 1, backgroundColor: colors.border, overflow: 'hidden' },
  event: { gap: 2, paddingBottom: spacing.md },
});
