import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Header, Input, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { isValidPhone } from '../../utils/validators';
import { sendOtp } from '../../services/auth.service';

export function PhoneLoginScreen({ navigation }: ScreenProps<'PhoneLogin'>) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const valid = isValidPhone(phone);

  const submit = async () => {
    if (!valid)
      return setError(
        'Enter a 10-digit mobile number starting with 6, 7, 8 or 9',
      );
    setLoading(true);
    setError(null);
    try {
      await sendOtp(phone);
      navigation.navigate('VerifyOtp', { phone });
    } catch (e: any) {
      setError(e?.message ?? 'Could not send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      header={<Header />}
      bar={false}
      footer={
        <Button
          title="Get OTP"
          onPress={submit}
          loading={loading}
          disabled={phone.length < 10}
        />
      }
    >
      <AppText variant="h1" style={styles.title}>
        Enter your mobile number
      </AppText>
      <AppText variant="body" color={colors.textSecondary} style={styles.sub}>
        We will send a 6-digit OTP to verify it's you.
      </AppText>
      <View style={styles.form}>
        <Input
          big
          prefix="+91"
          value={phone}
          onChangeText={t => {
            setPhone(t.replace(/\D/g, '').slice(0, 10));
            setError(null);
          }}
          placeholder="98765 43210"
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={10}
          autoFocus
          error={error}
          returnKeyType="done"
          onSubmitEditing={submit}
          accessibilityLabel="Mobile number"
        />
      </View>
      <AppText variant="small" color={colors.textMuted}>
        By continuing you agree to our Terms of Use and Privacy Policy.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
  sub: { marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
});
