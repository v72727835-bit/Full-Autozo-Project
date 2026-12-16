import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Header,
  Icon,
  IconButton,
  Screen,
} from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n';

export function AddressesScreen({
  route,
  navigation,
}: ScreenProps<'Addresses'>) {
  const t = useT();
  const pick = route.params?.pick;
  const addresses = useAppStore(s => s.addresses);
  const remove = useAppStore(s => s.removeAddress);
  const setDefault = useAppStore(s => s.setDefaultAddress);

  const choose = (id: string) => {
    if (!pick) return;
    setDefault(id);
    navigation.goBack();
  };

  return (
    <Screen
      header={<Header title={pick ? 'Choose address' : 'Saved addresses'} />}
      footer={
        <Button
          title="Add new address"
          icon="add"
          onPress={() => navigation.navigate('AddAddress')}
        />
      }
    >
      {!addresses.length ? (
        <EmptyState
          icon="home-outline"
          title="No saved address"
          body="Add where you want parts delivered or the mechanic to come."
        />
      ) : (
        addresses.map(a => (
          <Card
            key={a.id}
            style={[styles.row, a.isDefault && styles.on]}
            onPress={pick ? () => choose(a.id) : undefined}
          >
            <Icon
              name={
                a.label === 'Home'
                  ? 'home'
                  : a.label === 'Work'
                  ? 'briefcase'
                  : 'location'
              }
              size={22}
              color={a.isDefault ? colors.violet : colors.textSecondary}
            />
            <View style={styles.flex}>
              <AppText variant="bodyStrong">
                {a.label}
                {a.isDefault ? `  ·  ${t('Default')}` : ''}
              </AppText>
              <AppText variant="small" color={colors.textSecondary}>
                {[a.line1, a.line2, a.city, a.pincode]
                  .filter(Boolean)
                  .join(', ')}
              </AppText>
            </View>
            {!pick ? (
              <IconButton
                icon="trash-outline"
                label={`Remove ${a.label} address`}
                size={40}
                onPress={() =>
                  Alert.alert(t('Remove address?'), undefined, [
                    { text: t('Keep'), style: 'cancel' },
                    {
                      text: t('Remove'),
                      style: 'destructive',
                      onPress: () => remove(a.id),
                    },
                  ])
                }
              />
            ) : null}
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  on: { borderColor: colors.primary },
  flex: { flex: 1 },
});
