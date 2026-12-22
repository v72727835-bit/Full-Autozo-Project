import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Input, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { run } from '../../services/live';
import { useAppStore } from '../../store/useAppStore';

/** First login only. Partners see this name on the request. */
export function YourNameScreen() {
  const update = useAppStore(s => s.updateProfile);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const save = async () => {
    const value = name.trim();
    if (value.length < 2) return setError('Enter your name');
    setLoading(true);
    setError(null);
    try {
      await run('updateProfile', { name: value });
      update({ name: value });
      // The root navigator moves on by itself once the name is there.
    } catch (e: any) {
      setError(e?.message ?? 'Could not save');
      setLoading(false);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button
          title="Continue"
          onPress={save}
          loading={loading}
          disabled={name.trim().length < 2}
        />
      }
    >
      <AppText variant="h1" style={styles.title}>
        What is your name?
      </AppText>
      <AppText color={colors.textSecondary}>
        Garages, shops and riders will use it when they talk to you.
      </AppText>
      <View style={styles.form}>
        <Input
          big
          value={name}
          onChangeText={v => {
            setName(v);
            setError(null);
          }}
          placeholder="Your full name"
          autoCapitalize="words"
          autoComplete="name"
          autoFocus
          maxLength={80}
          error={error}
          returnKeyType="done"
          onSubmitEditing={save}
          accessibilityLabel="Your full name"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.xxl, marginBottom: spacing.xs },
  form: { marginTop: spacing.xl },
});
