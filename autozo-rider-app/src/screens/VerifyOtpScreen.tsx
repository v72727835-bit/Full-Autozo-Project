import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Header, OtpInput, Screen } from '../components';
import { colors, spacing } from '../theme';
import type { ScreenProps } from '../navigation/types';
import { sendOtp, verifyOtp } from '../services/rider';
import { toast } from '../services/toast';
import { useT } from '../i18n';
import { formatPhone } from '../utils/format';

const WAIT_SECONDS = 30;

export function VerifyOtpScreen({
  route,
  navigation,
}: ScreenProps<'VerifyOtp'>) {
  const t = useT();
  const { phone } = route.params;
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(WAIT_SECONDS);

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const verify = async (value: string) => {
    setBusy(true);
    setError('');
    try {
      // The navigator moves on by itself after this.
      await verifyOtp(phone, value);
    } catch (e) {
      setError((e as Error).message);
      setCode('');
      setBusy(false);
    }
  };

  const again = async () => {
    setWait(WAIT_SECONDS);
    setError('');
    try {
      await sendOtp(phone);
      toast('A new OTP is on the way.', 'ok');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Screen
      header={<Header title="Enter OTP" />}
      footer={
        <Button
          title="Verify and continue"
          onPress={() => verify(code)}
          loading={busy}
          disabled={code.length !== 6}
        />
      }
    >
      <View style={styles.sent}>
        <AppText style={styles.flex}>
          {t('We sent a 6-digit code to {phone}', {
            phone: formatPhone(phone),
          })}
        </AppText>
        <Button
          title="Change"
          variant="outline"
          size="sm"
          fullWidth={false}
          onPress={navigation.goBack}
        />
      </View>
      <OtpInput
        value={code}
        error={!!error}
        onChange={v => {
          setCode(v);
          setError('');
          if (v.length === 6 && !busy) verify(v);
        }}
      />
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {wait ? (
        <AppText color={colors.textSecondary}>
          {t('You can ask for a new code in {n} seconds', { n: wait })}
        </AppText>
      ) : (
        <Button
          title="Send the OTP again"
          variant="outline"
          size="md"
          onPress={again}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
