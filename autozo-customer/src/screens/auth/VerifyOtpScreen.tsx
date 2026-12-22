import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Header,
  InfoBanner,
  OtpInput,
  Screen,
} from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { formatPhone } from '../../utils/format';
import { sendOtp, verifyOtp } from '../../services/auth.service';
import { useAppStore } from '../../store/useAppStore';
import { ENV } from '../../config/env';
import { useT } from '../../i18n';

const RESEND_SECONDS = 30;

export function VerifyOtpScreen({
  route,
  navigation,
}: ScreenProps<'VerifyOtp'>) {
  const t = useT();
  const { phone } = route.params;
  const signIn = useAppStore(s => s.signIn);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const verify = async (value = code) => {
    if (value.length !== 6) return;
    setLoading(true);
    setError(null);
    try {
      const res = await verifyOtp(phone, value);
      signIn(res.user, res.token);
      // Root navigator moves to location setup automatically once signed in.
    } catch (e: any) {
      setError(e?.message ?? 'Could not verify OTP');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setSeconds(RESEND_SECONDS);
    setError(null);
    try {
      await sendOtp(phone);
    } catch (e: any) {
      setError(e?.message ?? 'Could not resend OTP');
    }
  };

  return (
    <Screen
      header={<Header />}
      footer={
        <Button
          title="Verify and continue"
          onPress={() => verify()}
          loading={loading}
          disabled={code.length !== 6}
        />
      }
    >
      <AppText variant="h1" style={styles.title}>
        Enter OTP
      </AppText>
      <View style={styles.subRow}>
        <AppText variant="body" color={colors.textSecondary}>
          {t('Sent to {phone}', { phone: formatPhone(phone) })}{' '}
        </AppText>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={8}
          accessibilityRole="button"
        >
          <AppText variant="bodyStrong" color={colors.violet}>
            Change
          </AppText>
        </Pressable>
      </View>

      <View style={styles.otp}>
        <OtpInput
          value={code}
          error={!!error}
          onChange={v => {
            setCode(v);
            setError(null);
            if (v.length === 6) verify(v);
          }}
        />
        {error ? (
          <AppText variant="small" color={colors.danger} style={styles.err}>
            {error}
          </AppText>
        ) : null}
      </View>

      <View style={styles.resend}>
        {seconds > 0 ? (
          <AppText variant="body" color={colors.textSecondary}>
            {t('Resend OTP in {time}', {
              time: `0:${String(seconds).padStart(2, '0')}`,
            })}
          </AppText>
        ) : (
          <Pressable onPress={resend} hitSlop={8} accessibilityRole="button">
            <AppText variant="bodyStrong" color={colors.violet}>
              Resend OTP
            </AppText>
          </Pressable>
        )}
      </View>

      {!ENV.USE_FIREBASE_OTP ? (
        <InfoBanner
          text={t(
            'Demo mode: use OTP {otp}. Real Firebase OTP turns on in config.',
            { otp: ENV.DEMO_OTP },
          )}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
  subRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  otp: { marginTop: spacing.xxl },
  err: { marginTop: spacing.md },
  resend: { marginTop: spacing.xl, marginBottom: spacing.xl },
});
