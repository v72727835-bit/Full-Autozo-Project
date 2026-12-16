import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Icon, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { getOrder } from '../../services/marketplace.service';
import { useAsync } from '../../utils/useAsync';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

export function PaymentSuccessScreen({
  route,
  navigation,
}: ScreenProps<'PaymentSuccess'>) {
  const t = useT();
  const { orderId } = route.params;
  const { data: order } = useAsync(() => getOrder(orderId), [orderId]);
  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.actions}>
          <Button
            title="Track booking"
            iconRight="arrow-forward"
            onPress={() => navigation.replace('OrderTracking', { orderId })}
          />
          <Button
            title="Back to home"
            variant="ghost"
            onPress={() => navigation.navigate('Main', { screen: 'Home' })}
          />
        </View>
      }
    >
      <View style={styles.center}>
        <View style={styles.ring}>
          <View style={styles.check}>
            <Icon name="checkmark" size={48} color={colors.onAccent} />
          </View>
        </View>
        <AppText variant="h1" align="center" style={styles.title}>
          Booking confirmed
        </AppText>
        <AppText variant="body" color={colors.textSecondary} align="center">
          {order
            ? t('{amount} paid to {name}', {
                amount: formatINR(order.total),
                name: order.business.name,
              })
            : 'Payment received'}
        </AppText>
      </View>
      {order ? (
        <Card style={styles.otp}>
          <AppText variant="caption" color={colors.textSecondary}>
            YOUR DELIVERY / COMPLETION OTP
          </AppText>
          <AppText variant="hero" style={styles.otpText}>
            {order.deliveryOtp.split('').join(' ')}
          </AppText>
          <AppText variant="small" color={colors.textSecondary} align="center">
            Share it with the rider or mechanic only after you receive the part
            or the work is done.
          </AppText>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingTop: spacing.huge },
  ring: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: spacing.xxl, marginBottom: spacing.sm },
  otp: { marginTop: spacing.xxxl, alignItems: 'center', gap: spacing.sm },
  otpText: { letterSpacing: 6 },
  actions: { gap: spacing.xs },
});
