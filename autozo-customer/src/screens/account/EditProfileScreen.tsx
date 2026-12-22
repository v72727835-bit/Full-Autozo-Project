import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText, Button, Header, Input, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { run } from '../../services/live';
import { useAppStore } from '../../store/useAppStore';
import { formatPhone } from '../../utils/format';
import { useT } from '../../i18n';

export function EditProfileScreen({ navigation }: ScreenProps<'EditProfile'>) {
  const t = useT();
  const user = useAppStore(s => s.user);
  const update = useAppStore(s => s.updateProfile);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (email && !/^\S+@\S+\.\S+$/.test(email))
      return setError('Enter a valid email or leave it empty');
    setSaving(true);
    try {
      await run('updateProfile', { name: name.trim(), email: email.trim() });
      update({ name: name.trim(), email: email.trim() || undefined });
      navigation.goBack();
    } catch (e: any) {
      setError(e?.message ?? 'Could not save');
      setSaving(false);
    }
  };

  return (
    <Screen
      header={<Header title="Profile" />}
      footer={
        <Button
          title="Save"
          onPress={save}
          loading={saving}
          disabled={name.trim().length < 2}
        />
      }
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
        onChangeText={v => {
          setEmail(v);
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
        {t('Mobile number {phone} is verified and used to log in.', {
          phone: user ? formatPhone(user.phone) : '',
        })}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ phone: { marginTop: spacing.sm } });
