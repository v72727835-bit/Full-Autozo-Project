import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  ErrorState,
  Header,
  LoadingState,
  Screen,
} from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { getOrder } from '../../services/marketplace.service';
import { categoryById } from '../../data/catalog';
import { useAsync } from '../../utils/useAsync';
import { useT } from '../../i18n';
import { formatDateTime, formatINR, formatPlate } from '../../utils/format';

/** Bill of one booking, in the name of the shop that did the work. */
export function InvoiceScreen({ route }: ScreenProps<'Invoice'>) {
  const t = useT();
  const {
    data: o,
    loading,
    error,
    reload,
  } = useAsync(() => getOrder(route.params.orderId), [route.params.orderId]);
  if (loading)
    return (
      <Screen header={<Header title="Invoice" />} scroll={false}>
        <LoadingState />
      </Screen>
    );
  if (error || !o)
    return (
      <Screen header={<Header title="Invoice" />} scroll={false}>
        <ErrorState message={error ?? 'Not found'} onRetry={reload} />
      </Screen>
    );

  const share = () =>
    Share.share({
      message: [
        `${t('Invoice')} ${o.id}, ${formatDateTime(o.createdAt)}`,
        o.business.name,
        o.gstin ? `GSTIN ${o.gstin}` : '',
        ...o.items.map(i => `${i.name} x ${i.qty}: ${formatINR(i.price)}`),
        `GST: ${formatINR(o.gst)}`,
        `${t('Total')}: ${formatINR(o.total)}`,
      ]
        .filter(Boolean)
        .join('\n'),
    });

  return (
    <Screen
      header={<Header title="Invoice" />}
      footer={
        <Button
          title="Share invoice"
          icon="share-outline"
          variant="light"
          onPress={share}
        />
      }
    >
      <Card tone="light" style={styles.paper}>
        <View style={styles.head}>
          <View>
            <AppText variant="h2" color={colors.text}>
              {o.gstin ? 'Tax invoice' : 'Bill'}
            </AppText>
          </View>
          <View style={styles.right}>
            <AppText variant="smallStrong" color={colors.text}>
              {o.id}
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {formatDateTime(o.createdAt)}
            </AppText>
          </View>
        </View>
        <View style={styles.sep} />
        <AppText variant="caption" color={colors.textSecondary}>
          Sold by
        </AppText>
        <AppText variant="bodyStrong" color={colors.text}>
          {o.business.name}
        </AppText>
        {o.businessAddress ? (
          <AppText variant="small" color={colors.textSecondary}>
            {o.businessAddress}
          </AppText>
        ) : null}
        <AppText variant="small" color={colors.textSecondary}>
          {o.gstin ? `GSTIN ${o.gstin}` : 'This shop has no GST number'}
        </AppText>
        <View style={styles.gap} />
        <AppText variant="caption" color={colors.textSecondary}>
          For vehicle
        </AppText>
        <AppText variant="bodyStrong" color={colors.text}>
          {o.vehicle.brand} {o.vehicle.model}{' '}
          {o.vehicle.plateNumber
            ? `(${formatPlate(o.vehicle.plateNumber)})`
            : ''}
        </AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {categoryById(o.categoryId).name}
        </AppText>
        <View style={styles.sep} />
        {o.items.map((it, i) => (
          <Line
            key={i}
            label={`${it.name} x ${it.qty}`}
            value={formatINR(it.price)}
          />
        ))}
        <Line label="Delivery / visit" value={formatINR(o.deliveryFee)} />
        <Line label="CGST" value={formatINR(o.gst / 2)} />
        <Line label="SGST" value={formatINR(o.gst / 2)} />
        <View style={styles.sep} />
        <Line
          label={o.paid ? 'Total paid' : 'Total to pay'}
          value={formatINR(o.total)}
          strong
        />
        <AppText
          variant="small"
          color={colors.textSecondary}
          style={styles.method}
        >
          {o.paymentMethod === 'cod'
            ? 'Cash or UPI to the partner'
            : 'Paid online'}
        </AppText>
      </Card>
    </Screen>
  );
}

function Line({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={styles.line}>
      <AppText
        variant={strong ? 'h3' : 'body'}
        color={colors.text}
        style={styles.flex}
      >
        {label}
      </AppText>
      <AppText variant={strong ? 'h3' : 'bodyStrong'} color={colors.text}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { marginTop: spacing.sm, padding: spacing.xl },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  right: { alignItems: 'flex-end' },
  sep: {
    height: 1,
    backgroundColor: colors.divider,
    marginVertical: spacing.lg,
  },
  gap: { height: spacing.md },
  line: { flexDirection: 'row', paddingVertical: 4, gap: spacing.md },
  flex: { flex: 1 },
  method: { marginTop: spacing.sm },
});
