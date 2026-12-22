import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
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
  LiveMap,
  LoadingState,
  PlateBadge,
  PriceRow,
  Screen,
  StatusBadge,
  StatusTimeline,
  Monogram,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { cancelOrder, getOrder } from '../../services/marketplace.service';
import { categoryById } from '../../data/catalog';
import { Order } from '../../types/models';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

const POLL_MS = 6000;

const REFUND_TITLE: Record<string, string> = {
  Requested: 'Refund of {amount} is being checked',
  Processing: 'Refund of {amount} is on the way',
  Refunded: '{amount} refunded',
  Rejected: 'Refund of {amount} was not approved',
  Failed: 'Refund of {amount} is delayed, we are on it',
};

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

  // Live status: ask again while the screen is open.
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
  const cancelNote = order.timeline.find(e => e.status === 'Cancelled')?.note;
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
      order.paid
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
              Alert.alert(t('Could not cancel'), t(e?.message ?? ''));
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
        <StatusBadge
          status={order.status}
          categoryId={order.categoryId}
          payment={order.paymentMethod}
        />
        <AppText variant="h2">{formatINR(order.total)}</AppText>
      </View>

      {order.status === 'PaymentPending' ? (
        <Card tone="alt" style={styles.payCard}>
          <Icon name="wallet" size={22} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Payment pending</AppText>
            <AppText variant="small" color={colors.textSecondary}>
              The partner confirmed. The work starts after you choose how to
              pay.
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

      {order.status === 'Received' ? (
        <Card tone="alt" style={styles.payCard}>
          <Icon name="hourglass-outline" size={22} color={colors.text} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Waiting for the partner</AppText>
            <AppText variant="small" color={colors.textSecondary}>
              The partner confirms the booking first. You get an alert, then you
              can pay.
            </AppText>
          </View>
        </Card>
      ) : null}

      {order.status === 'Cancelled' && cancelNote ? (
        <AppText color={colors.textSecondary} style={styles.note}>
          {cancelNote}
        </AppText>
      ) : null}
      {order.refund ? (
        <Card tone="alt" style={styles.payCard}>
          <Icon name="wallet" size={22} color={colors.text} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">
              {t(REFUND_TITLE[order.refund.status] ?? 'Refund', {
                amount: formatINR(order.refund.amount),
              })}
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {order.refund.status === 'Rejected'
                ? order.refund.note ?? ''
                : order.refund.reference
                ? t('Bank reference {ref}', { ref: order.refund.reference })
                : 'It goes back the same way you paid.'}
            </AppText>
          </View>
        </Card>
      ) : null}

      {order.rider?.at ? (
        <View style={styles.map}>
          <LiveMap rider={order.rider.at} home={order} />
        </View>
      ) : null}

      {order.deliveryOtp &&
      ['Paid', 'Processing', 'OutForDelivery'].includes(order.status) ? (
        <Card style={styles.otp}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Completion OTP</AppText>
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
          <Monogram icon="person" />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{order.rider.name}</AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {[
                t('Rider'),
                order.rider.vehicle,
                order.rider.rating
                  ? t('rated {n} of 5', { n: order.rider.rating })
                  : '',
              ]
                .filter(Boolean)
                .join(', ')}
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
        <Monogram name={order.business.name} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{order.business.name}</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {order.businessAddress ??
              `${order.business.type}, ${order.business.distanceKm} km`}
          </AppText>
        </View>
        {order.businessPhone ? (
          <IconButton
            icon="call"
            label="Call partner"
            size={44}
            variant="light"
            onPress={() => Linking.openURL(`tel:${order.businessPhone}`)}
          />
        ) : null}
        <IconButton
          icon="chatbubble-ellipses"
          label="Chat with partner"
          size={44}
          onPress={() =>
            navigation.navigate('Chat', {
              orderId: order.id,
              title: order.business.name,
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
          payment={order.paymentMethod}
        />
      </Card>

      {order.proofs.length ? (
        <>
          <AppText variant="h3" style={styles.section}>
            Photos and videos of the work
          </AppText>
          <View style={styles.proofs}>
            {order.proofs.map(p => (
              <Pressable
                key={p.kind}
                onPress={() => p.url && Linking.openURL(p.url)}
                style={styles.proof}
                accessibilityRole="button"
                accessibilityLabel={p.kind}
              >
                {p.type === 'video' || p.kind === 'document' ? (
                  <View style={[styles.proofImage, styles.video]}>
                    <Icon
                      name={p.type === 'video' ? 'play' : 'document-text'}
                      size={28}
                      color={colors.onSelected}
                    />
                  </View>
                ) : (
                  <Image source={{ uri: p.url }} style={styles.proofImage} />
                )}
                <AppText variant="small" numberOfLines={1}>
                  {p.kind.charAt(0).toUpperCase() + p.kind.slice(1)}
                </AppText>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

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
        {order.paymentMethod === 'cod' && !order.paid ? (
          <PriceRow
            label="Payment"
            value={t('Pay {amount} at the end', {
              amount: formatINR(order.total),
            })}
            muted
          />
        ) : null}
        <PriceRow label="GST" value={formatINR(order.gst)} muted />
        <Divider />
        <PriceRow label="Total" value={formatINR(order.total)} strong />
      </Card>

      <View style={styles.actions}>
        {['Completed', 'Closed'].includes(order.status) && !order.rated ? (
          <Button
            title="Rate your experience"
            icon="star"
            onPress={() => navigation.navigate('Rate', { orderId: order.id })}
          />
        ) : null}
        {order.paid || ['Completed', 'Closed'].includes(order.status) ? (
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
  note: { marginBottom: spacing.md },
  proofs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  proof: { width: 104, gap: spacing.xs },
  proofImage: {
    width: 104,
    height: 104,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  video: {
    backgroundColor: colors.selected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otp: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  otpText: { letterSpacing: 4 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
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
