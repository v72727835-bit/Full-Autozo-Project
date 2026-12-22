import React from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';
import { AppText, Card, Chip, Header, ListRow, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { api } from '../../services/api/client';
import { run } from '../../services/live';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n';

function Row({
  title,
  body,
  value,
  onChange,
}: {
  title: string;
  body: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {body}
        </AppText>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface}
        accessibilityLabel={title}
      />
    </View>
  );
}

export function SettingsScreen() {
  const t = useT();
  const settings = useAppStore(s => s.settings);
  const update = useAppStore(s => s.updateSettings);
  const quiet = useAppStore(s => !!s.user?.quiet);
  const updateProfile = useAppStore(s => s.updateProfile);

  const setMessages = async (on: boolean) => {
    updateProfile({ quiet: !on });
    try {
      await run('updateProfile', { quiet: !on });
    } catch (e: any) {
      updateProfile({ quiet });
      Alert.alert(t('Could not save'), t(e?.message ?? ''));
    }
  };

  const askDelete = () =>
    Alert.alert(
      t('Delete your account?'),
      t(
        'Your name, number, address and vehicles are removed for good. Old bills stay with the shops because the law asks for it.',
      ),
      [
        { text: t('Keep'), style: 'cancel' },
        {
          text: t('Delete account'),
          style: 'destructive',
          onPress: async () => {
            try {
              await api('/customer/do/deleteAccount', { body: {} });
            } catch (e: any) {
              // The login closes together with the account, so 401 means it worked.
              if (e?.status !== 401)
                return Alert.alert(t('Could not delete'), t(e?.message ?? ''));
            }
            const store = useAppStore.getState();
            store.signOut();
            useAppStore.setState({ owner: null, vehicles: [], addresses: [] });
          },
        },
      ],
    );

  return (
    <Screen header={<Header title="Settings" />}>
      <AppText variant="h3" style={styles.section}>
        Booking updates
      </AppText>
      <Card>
        <Row
          title="WhatsApp or SMS"
          body="Quotes, payment and delivery. In the app you always see them."
          value={!quiet}
          onChange={setMessages}
        />
      </Card>
      <AppText variant="h3" style={styles.section}>
        Language
      </AppText>
      <View style={styles.chips}>
        {(['English', 'हिन्दी'] as const).map(l => (
          <Chip
            key={l}
            label={l}
            selected={settings.language === l}
            onPress={() => update({ language: l })}
          />
        ))}
      </View>
      <AppText variant="h3" style={styles.section}>
        Account
      </AppText>
      <Card>
        <ListRow
          icon="trash-outline"
          title="Delete account"
          danger
          onPress={askDelete}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl, marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', gap: spacing.sm },
});
