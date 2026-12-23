import React, { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { useT } from '../i18n';

type Props = {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  error?: boolean;
  autoFocus?: boolean;
};

/** Six boxes backed by one hidden input, so paste and SMS autofill both work. */
export function OtpInput({
  value,
  onChange,
  length = 6,
  error,
  autoFocus = true,
}: Props) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const t = useT();
  return (
    <Pressable
      onPress={() => ref.current?.focus()}
      accessibilityLabel={t('Enter OTP')}
      style={styles.row}
    >
      {Array.from({ length }).map((_, i) => {
        const active = i === value.length;
        return (
          <View
            key={i}
            style={[styles.box, active && styles.active, error && styles.error]}
          >
            <AppText variant="h1">{value[i] ?? ''}</AppText>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={v => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus={autoFocus}
        maxLength={length}
        style={styles.hidden}
        caretHidden
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  box: {
    flex: 1,
    aspectRatio: 0.86,
    maxWidth: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { borderColor: colors.primary, borderWidth: 2 },
  error: { borderColor: colors.danger },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
