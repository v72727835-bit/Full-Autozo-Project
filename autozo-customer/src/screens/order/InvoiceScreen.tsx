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
import { categoryById } from '../../mocks/catalog';
import { useAsync } from '../../utils/useAsync';
import { formatDateTime, formatINR, formatPlate } from '../../utils/format';

/** GST invoice view. Production: download the PDF the backend already generates. */
export function InvoiceScreen({ route }: ScreenProps<'Invoice'>) {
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
      message: `Autozo invoice ${o.id}\n${o.business.name}\nTotal ${formatINR(
        o.total,
      )} (incl. GST ${formatINR(o.gst)})`,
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
            <AppText variant="h2" color={colors.textOnLight}>
              AUTOZO
            </AppText>
            <AppText variant="small" color={colors.textOnLightSecondary}>
              Tax invoice
            </AppText>
          </View>
          <View style={styles.right}>
            <AppText variant="smallStrong" color={colors.textOnLight}>
              {o.id}
            </AppText>
            <AppText variant="small" color={colors.textOnLightSecondary}>
              {formatDateTime(o.createdAt)}
            </AppText>
          </View>
        </View>
        <View style={styles.sep} />
        <AppText variant="caption" color={colors.textOnLightSecondary}>
          SOLD BY
        </AppText>
        <AppText variant="bodyStrong" color={colors.textOnLight}>
          {o.business.name}
        </AppText>
        <AppText variant="small" color={colors.textOnLightSecondary}>
          GSTIN: shown once partner KYC is live
        </AppText>
        <View style={styles.gap} />
        <AppText variant="caption" color={colors.textOnLightSecondary}>
          FOR VEHICLE
        </AppText>
        <AppText variant="bodyStrong" color={colors.textOnLight}>
          {o.vehicle.brand} {o.vehicle.model}{' '}
          {o.vehicle.plateNumber
            ? `· ${formatPlate(o.vehicle.plateNumber)}`
            : ''}
        </AppText>
        <AppText variant="small" color={colors.textOnLightSecondary}>
          {categoryById(o.categoryId).name}
        </AppText>
        <View style={styles.sep} />
        {o.items.map((it, i) => (
          <Line
            key={i}
            label={`${it.name} × ${it.qty}`}
            value={formatINR(it.price)}
          />
        ))}
        <Line label="Delivery / visit" value={formatINR(o.deliveryFee)} />
        <Line label="CGST 9%" value={formatINR(o.gst / 2)} />
        <Line label="SGST 9%" value={formatINR(o.gst / 2)} />
        <View style={styles.sep} />
        <Line label="Total paid" value={formatINR(o.total)} strong />
        <AppText
          variant="small"
          color={colors.textOnLightSecondary}
          style={styles.method}
        >
          Paid by {o.paymentMethod?.toUpperCase()}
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
        color={colors.textOnLight}
        style={styles.flex}
      >
        {label}
      </AppText>
      <AppText
        variant={strong ? 'h3' : 'bodyStrong'}
        color={colors.textOnLight}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { marginTop: spacing.sm, padding: spacing.xl },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  right: { alignItems: 'flex-end' },
  sep: { height: 1, backgroundColor: '#E2E2EA', marginVertical: spacing.lg },
  gap: { height: spacing.md },
  line: { flexDirection: 'row', paddingVertical: 4, gap: spacing.md },
  flex: { flex: 1 },
  method: { marginTop: spacing.sm },
});
