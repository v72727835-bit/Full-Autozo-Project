import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText, Button, Header, Input, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { formatPhone } from '../../utils/format';

export function EditProfileScreen({ navigation }: ScreenProps<'EditProfile'>) {
  const user = useAppStore(s => s.user);
  const update = useAppStore(s => s.updateProfile);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (email && !/^\S+@\S+\.\S+$/.test(email))
      return setError('Enter a valid email or leave it empty');
    update({ name: name.trim(), email: email.trim() || undefined });
    navigation.goBack();
  };

  return (
    <Screen
      header={<Header title="Profile" />}
      footer={<Button title="Save" onPress={save} disabled={!name.trim()} />}
    >
      <Input
        label="Full name"
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        autoCapitalize="words"
        autoFocus
      />
      <Input
        label="Email (optional)"
        value={email}
        onChangeText={t => {
          setEmail(t);
          setError(null);
        }}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        error={error}
      />
      <AppText
        variant="small"
        color={colors.textSecondary}
        style={styles.phone}
      >
        Mobile number {user ? formatPhone(user.phone) : ''} is verified and used
        to log in.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ phone: { marginTop: spacing.sm } });
