import React, { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  Divider,
  ErrorState,
  Header,
  Icon,
  IconButton,
  LoadingState,
  PlateBadge,
  PriceRow,
  RouteMap,
  Screen,
  StatusBadge,
  StatusTimeline,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import {
  cancelOrder,
  getOrder,
  STATUS_FLOW,
} from '../../services/marketplace.service';
import { categoryById } from '../../mocks/catalog';
import { Order } from '../../types/models';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

const POLL_MS = 4000;

export function OrderTrackingScreen({
  route,
  navigation,
}: ScreenProps<'OrderTracking'>) {
  const t = useT();
  const { orderId } = route.params;
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrder(await getOrder(orderId));
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load booking');
    }
  }, [orderId]);

  // Live status: poll while the screen is open. Production: push notification / socket triggers a reload.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, POLL_MS);
      return () => clearInterval(timer);
    }, [load]),
  );

  if (error && !order)
    return (
      <Screen header={<Header title="Booking" />} scroll={false}>
        <ErrorState message={error} onRetry={load} />
      </Screen>
    );
  if (!order)
    return (
      <Screen header={<Header title="Booking" />} scroll={false}>
        <LoadingState />
      </Screen>
    );

  const category = categoryById(order.categoryId);
  const idx = STATUS_FLOW.indexOf(order.status);
  const progress = Math.max(0.05, Math.min(1, (idx - 3) / 3));
  const showMap =
    ['Processing', 'OutForDelivery'].includes(order.status) &&
    category.kind !== 'document';
  const canCancel = [
    'Received',
    'Accepted',
    'PaymentPending',
    'Paid',
    'Processing',
  ].includes(order.status);

  const confirmCancel = () =>
    Alert.alert(
      t('Cancel this booking?'),
      order.paymentMethod && order.paymentMethod !== 'cod'
        ? t('Your money will be refunded to the same account.')
        : undefined,
      [
        { text: t('Keep booking'), style: 'cancel' },
        {
          text: t('Cancel booking'),
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              setOrder(await cancelOrder(order.id));
            } catch (e: any) {
              Alert.alert(t('Could not cancel'), e?.message);
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    );

  return (
    <Screen
      header={
        <Header
          title={category.name}
          subtitle={`${t('Booking')} ${order.id}`}
          onBack={() =>
            navigation.canGoBack()
              ? navigation.goBack()
              : navigation.navigate('Main', { screen: 'Orders' })
          }
        />
      }
      onRefresh={load}
      refreshing={false}
    >
      <View style={styles.statusRow}>
        <StatusBadge status={order.status} categoryId={order.categoryId} />
        <AppText variant="h2">{formatINR(order.total)}</AppText>
      </View>

      {order.status === 'PaymentPending' ? (
        <Card tone="alt" style={styles.payCard}>
          <Icon name="wallet" size={22} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Payment pending</AppText>
            <AppText variant="small" color={colors.textSecondary}>
              Pay to confirm. The partner starts after payment.
            </AppText>
          </View>
          <Button
            title="Pay now"
            size="sm"
            fullWidth={false}
            onPress={() =>
              navigation.navigate('Payment', { orderId: order.id })
            }
          />
        </Card>
      ) : null}

      {showMap ? (
        <View style={styles.map}>
          <RouteMap
            progress={order.status === 'OutForDelivery' ? 0.7 : progress}
          />
          <View style={styles.mapLabel}>
            <AppText variant="smallStrong" color={colors.textOnLight}>
              {order.status === 'OutForDelivery'
                ? 'On the way to you'
                : 'Preparing at partner'}
            </AppText>
          </View>
        </View>
      ) : null}

      {!['Closed', 'Cancelled', 'Completed'].includes(order.status) &&
      order.status !== 'PaymentPending' ? (
        <Card style={styles.otp}>
          <View style={styles.flex}>
            <AppText variant="caption" color={colors.textSecondary}>
              COMPLETION OTP
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              Share only when you receive it
            </AppText>
          </View>
          <AppText variant="display" style={styles.otpText}>
            {order.deliveryOtp}
          </AppText>
        </Card>
      ) : null}

      {order.rider ? (
        <Card style={styles.person}>
          <View style={styles.avatar}>
            <Icon name="person" size={22} color={colors.textOnLight} />
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{order.rider.name}</AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {t('Rider')} · ★ {order.rider.rating} · {order.rider.vehicle}
            </AppText>
          </View>
          <IconButton
            icon="call"
            label="Call rider"
            size={44}
            variant="light"
            onPress={() => Linking.openURL(`tel:${order.rider!.phone}`)}
          />
        </Card>
      ) : null}

      <Card style={styles.person}>
        <View style={styles.avatar}>
          <AppText variant="h3" color={colors.textOnLight}>
            {order.business.name.slice(0, 1)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{order.business.name}</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {order.business.type} · {order.business.distanceKm} km
          </AppText>
        </View>
        <IconButton
          icon="chatbubble-ellipses"
          label="Chat with partner"
          size={44}
          onPress={() =>
            navigation.navigate('Chat', {
              orderId: order.id,
              businessName: order.business.name,
            })
          }
        />
      </Card>

      <AppText variant="h3" style={styles.section}>
        Status
      </AppText>
      <Card>
        <StatusTimeline
          status={order.status}
          timeline={order.timeline}
          categoryId={order.categoryId}
        />
      </Card>

      <AppText variant="h3" style={styles.section}>
        Details
      </AppText>
      <Card style={styles.details}>
        <View style={styles.vehicleRow}>
          <AppText variant="bodyStrong" style={styles.flex}>
            {order.vehicle.brand} {order.vehicle.model}
          </AppText>
          <PlateBadge plate={order.vehicle.plateNumber} size="sm" />
        </View>
        {order.slot ? <PriceRow label="Slot" value={order.slot} muted /> : null}
        <AppText variant="small" color={colors.textSecondary}>
          {order.address}
        </AppText>
        <Divider />
        {order.items.map((it, i) => (
          <PriceRow key={i} label={it.name} value={formatINR(it.price)} />
        ))}
        <PriceRow
          label="Delivery / visit"
          value={order.deliveryFee ? formatINR(order.deliveryFee) : 'Free'}
          muted
        />
        <PriceRow label="GST" value={formatINR(order.gst)} muted />
        <Divider />
        <PriceRow label="Total" value={formatINR(order.total)} strong />
      </Card>

      <View style={styles.actions}>
        {order.status === 'Completed' && !order.rated ? (
          <Button
            title="Rate your experience"
            icon="star"
            onPress={() => navigation.navigate('Rate', { orderId: order.id })}
          />
        ) : null}
        {order.paymentMethod ? (
          <Button
            title="View invoice"
            icon="receipt-outline"
            variant="outline"
            onPress={() =>
              navigation.navigate('Invoice', { orderId: order.id })
            }
          />
        ) : null}
        {order.status !== 'PaymentPending' ? (
          <Button
            title="Report a problem"
            icon="flag-outline"
            variant="ghost"
            onPress={() =>
              navigation.navigate('RaiseComplaint', { orderId: order.id })
            }
          />
        ) : null}
        {canCancel ? (
          <Button
            title="Cancel booking"
            variant="danger"
            onPress={confirmCancel}
            loading={cancelling}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  flex: { flex: 1 },
  payCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  map: { marginBottom: spacing.md },
  mapLabel: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.md,
    backgroundColor: colors.light,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    height: 30,
    justifyContent: 'center',
  },
  otp: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  otpText: { letterSpacing: 4 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: spacing.lg, marginBottom: spacing.md },
  details: { gap: 4 },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: 4,
  },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
});
