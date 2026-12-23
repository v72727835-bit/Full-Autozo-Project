import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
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
import {
  checkPayment,
  getOrder,
  payOnDelivery,
  startPayment,
} from '../../services/marketplace.service';
import { useLive } from '../../services/live';
import { categoryById } from '../../data/catalog';
import { useAsync } from '../../utils/useAsync';
import { preparePage } from '../../utils/openPage';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

type Way = 'online' | 'cod';

/**
 * Online payment happens on the bank gateway's own page in the browser.
 * We never see the card or UPI details, and only the gateway's answer marks the booking paid.
 */
export function PaymentScreen({ route, navigation }: ScreenProps<'Payment'>) {
  const t = useT();
  const { orderId } = route.params;
  const {
    data: order,
    loading,
    error,
    reload,
  } = useAsync(() => getOrder(orderId), [orderId]);
  const online = useLive(s => !!s.state?.onlinePayment);
  const [picked, setPicked] = useState<Way | null>(null);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const way: Way = picked ?? (online ? 'online' : 'cod');

  const done = useCallback(
    () => navigation.replace('PaymentSuccess', { orderId }),
    [navigation, orderId],
  );
  const check = useCallback(
    async (told: boolean) => {
      try {
        if (await checkPayment(orderId)) return done();
        if (told)
          setPayError(
            'The bank has not confirmed the payment yet. If money left your account, wait a minute and check again.',
          );
      } catch (e: any) {
        if (told) setPayError(e?.message ?? 'Could not check the payment');
      }
    },
    [orderId, done],
  );

  // Back from the browser: ask at once, then every few seconds for a while.
  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && tries++ < 40) check(false);
    }, 5000);
    const back = AppState.addEventListener('change', s => {
      if (s === 'active') check(false);
    });
    return () => {
      clearInterval(timer);
      back.remove();
    };
  }, [waiting, check]);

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
  const ways: { key: Way; icon: string; title: string; body: string }[] = [
    ...(online
      ? [
          {
            key: 'online' as const,
            icon: 'phone-portrait-outline',
            title: 'Pay online now',
            body: 'UPI, card or net banking on the bank gateway page',
          },
        ]
      : []),
    {
      key: 'cod',
      icon: 'cash-outline',
      title: isProduct ? 'Pay on delivery' : 'Pay after the work',
      body: isProduct
        ? 'Cash or UPI when it reaches you'
        : 'Cash or UPI to the partner when the work is done',
    },
  ];

  const pay = async () => {
    setBusy(true);
    setPayError(null);
    const page = way === 'online' ? preparePage() : null;
    try {
      if (!page) {
        await payOnDelivery(orderId);
        return done();
      }
      const url = await startPayment(orderId);
      setWaiting(true);
      await page.open(url);
    } catch (e: any) {
      page?.cancel();
      setPayError(e?.message ?? 'The payment page did not open. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const checkNow = async () => {
    setBusy(true);
    setPayError(null);
    await check(true);
    setBusy(false);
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
        waiting ? (
          <View style={styles.foot}>
            <Button
              title="I have paid, check now"
              onPress={checkNow}
              loading={busy}
            />
            <Button
              title="Choose another way to pay"
              variant="ghost"
              onPress={() => {
                setWaiting(false);
                setPayError(null);
              }}
            />
          </View>
        ) : (
          <Button
            title={
              way === 'cod'
                ? 'Confirm booking'
                : t('Pay {amount}', { amount: formatINR(order.total) })
            }
            icon="lock-closed"
            onPress={pay}
            loading={busy}
          />
        )
      }
    >
      <View style={styles.amount}>
        <AppText variant="small" color={colors.textSecondary}>
          Amount to pay
        </AppText>
        <AppText variant="hero">{formatINR(order.total)}</AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {order.business.name}, {t('Booking')} {order.id}
        </AppText>
      </View>

      {waiting ? (
        <InfoBanner
          icon="time"
          text="Finish the payment in the browser, then come back here. We check with the bank by ourselves."
        />
      ) : (
        <>
          <AppText variant="h3" style={styles.section}>
            Pay with
          </AppText>
          {ways.map(m => {
            const on = way === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => setPicked(m.key)}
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
        </>
      )}
      {payError ? (
        <AppText variant="small" color={colors.danger} style={styles.err}>
          {payError}
        </AppText>
      ) : null}
      {way === 'online' ? (
        <View style={styles.mt}>
          <InfoBanner
            icon="lock-closed"
            tone="success"
            text="If the partner cancels, the full amount goes back to the same account."
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  foot: { gap: spacing.sm },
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
