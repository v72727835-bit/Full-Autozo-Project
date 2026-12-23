import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Header,
  Icon,
  Input,
  LanguageToggle,
  Logo,
  Screen,
} from '../components';
import { colors, spacing } from '../theme';
import type { ScreenProps } from '../navigation/types';
import { sendOtp } from '../services/rider';
import { digitsOnly, isValidPhone } from '../utils/validators';

const POINTS = [
  { icon: 'location-outline', text: 'Jobs from shops 5 to 50 km around you' },
  { icon: 'cash-outline', text: 'See your fee before you accept' },
  { icon: 'wallet-outline', text: 'Fees are paid to your bank' },
];

export function LoginScreen({ navigation }: ScreenProps<'Login'>) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isValidPhone(phone))
      return setError(
        'Enter a 10-digit mobile number starting with 6, 7, 8 or 9',
      );
    setBusy(true);
    setError('');
    try {
      await sendOtp(phone);
      navigation.navigate('VerifyOtp', { phone });
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Screen
      header={
        <Header
          back={false}
          left={<Logo width={118} />}
          right={<LanguageToggle onInk />}
        />
      }
      footer={
        <Button
          title="Get OTP"
          onPress={submit}
          loading={busy}
          disabled={phone.length < 10}
        />
      }
    >
      <View style={styles.head}>
        <AppText variant="h1">Deliver with änshpath</AppText>
        <AppText color={colors.textSecondary}>
          Enter your mobile number. New riders register in the next step.
        </AppText>
      </View>
      <Input
        big
        label="Mobile number"
        prefix="+91"
        value={phone}
        onChangeText={v => {
          setPhone(digitsOnly(v).slice(0, 10));
          setError('');
        }}
        keyboardType="phone-pad"
        autoComplete="tel"
        error={error}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {POINTS.map(p => (
        <View key={p.text} style={styles.point}>
          <Icon name={p.icon} size={24} />
          <AppText style={styles.flex}>{p.text}</AppText>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginTop: spacing.sm },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
