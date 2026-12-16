import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  ErrorState,
  Header,
  Icon,
  InfoBanner,
  LoadingState,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { getOrder, payOrder } from '../../services/marketplace.service';
import { categoryById } from '../../mocks/catalog';
import { PaymentMethod } from '../../types/models';
import { useAsync } from '../../utils/useAsync';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

const METHODS: {
  key: PaymentMethod;
  icon: string;
  title: string;
  body: string;
  productsOnly?: boolean;
}[] = [
  {
    key: 'upi',
    icon: 'phone-portrait-outline',
    title: 'UPI',
    body: 'GPay, PhonePe, Paytm, BHIM',
  },
  {
    key: 'card',
    icon: 'card-outline',
    title: 'Debit / credit card',
    body: 'Visa, Mastercard, RuPay',
  },
  {
    key: 'netbanking',
    icon: 'business-outline',
    title: 'Net banking',
    body: 'All major banks',
  },
  {
    key: 'cod',
    icon: 'cash-outline',
    title: 'Pay on delivery',
    body: 'Cash or UPI to the rider',
    productsOnly: true,
  },
];

/** Payment step. Mock today; production uses the backend's Razorpay order + signature verify. */
export function PaymentScreen({ route, navigation }: ScreenProps<'Payment'>) {
  const t = useT();
  const { orderId } = route.params;
  const {
    data: order,
    loading,
    error,
    reload,
  } = useAsync(() => getOrder(orderId), [orderId]);
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  if (loading)
    return (
      <Screen header={<Header title="Payment" />} scroll={false}>
        <LoadingState />
      </Screen>
    );
  if (error || !order)
    return (
      <Screen header={<Header title="Payment" />} scroll={false}>
        <ErrorState message={error ?? 'Not found'} onRetry={reload} />
      </Screen>
    );

  const isProduct = categoryById(order.categoryId).kind === 'product';
  const pay = async () => {
    setPaying(true);
    setPayError(null);
    try {
      await payOrder(order.id, method);
      navigation.replace('PaymentSuccess', { orderId: order.id });
    } catch (e: any) {
      setPayError(e?.message ?? 'Payment failed. No money was taken.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <Screen
      header={
        <Header
          title="Payment"
          onBack={() => navigation.replace('OrderTracking', { orderId })}
        />
      }
      footer={
        <Button
          title={
            method === 'cod'
              ? 'Confirm order'
              : t('Pay {amount}', { amount: formatINR(order.total) })
          }
          icon="lock-closed"
          onPress={pay}
          loading={paying}
        />
      }
    >
      <View style={styles.amount}>
        <AppText variant="small" color={colors.textSecondary}>
          Amount to pay
        </AppText>
        <AppText variant="hero">{formatINR(order.total)}</AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {order.business.name} · {t('Booking')} {order.id}
        </AppText>
      </View>

      <AppText variant="h3" style={styles.section}>
        Pay with
      </AppText>
      {METHODS.filter(m => !m.productsOnly || isProduct).map(m => {
        const on = method === m.key;
        return (
          <Pressable
            key={m.key}
            onPress={() => setMethod(m.key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.method, on && styles.methodOn]}
          >
            <View style={styles.mIcon}>
              <Icon name={m.icon} size={22} color={colors.text} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{m.title}</AppText>
              <AppText variant="small" color={colors.textSecondary}>
                {m.body}
              </AppText>
            </View>
            <View style={[styles.radio, on && styles.radioOn]}>
              {on ? <View style={styles.dot} /> : null}
            </View>
          </Pressable>
        );
      })}
      {payError ? (
        <AppText variant="small" color={colors.danger} style={styles.err}>
          {payError}
        </AppText>
      ) : null}
      <View style={styles.mt}>
        <InfoBanner
          icon="lock-closed"
          tone="success"
          text="Payments are protected. If the partner cancels, you get a full refund."
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  amount: { alignItems: 'center', paddingVertical: spacing.xxl, gap: 4 },
  section: { marginBottom: spacing.md },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  methodOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  mIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  err: { marginTop: spacing.sm },
  mt: { marginTop: spacing.lg },
});
