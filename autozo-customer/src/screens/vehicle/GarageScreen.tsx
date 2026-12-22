import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  PlateBadge,
  Screen,
  VehicleHero,
} from '../../components';
import { colors, spacing } from '../../theme';
import { RootStackParamList } from '../../navigation/types';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { useT } from '../../i18n';

/** My vehicles: saved cars/bikes, pick the default one used across the app. */
export function GarageScreen() {
  const t = useT();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const vehicles = useAppStore(s => s.vehicles);
  const setDefault = useAppStore(s => s.setDefaultVehicle);
  const remove = useAppStore(s => s.removeVehicle);
  const current = useDefaultVehicle();

  const askRemove = (id: string, name: string) =>
    Alert.alert(
      t('Remove {name}?', { name }),
      t('You can add it again any time.'),
      [
        { text: t('Keep'), style: 'cancel' },
        { text: t('Remove'), style: 'destructive', onPress: () => remove(id) },
      ],
    );

  return (
    <Screen>
      <View style={styles.top}>
        <AppText variant="h1">My vehicles</AppText>
        <IconButton
          icon="add"
          label="Add vehicle"
          variant="light"
          onPress={() =>
            navigation.navigate('VehicleSearch', { mode: 'plate' })
          }
        />
      </View>
      {!vehicles.length ? (
        <EmptyState
          icon="car-sport-outline"
          title="No vehicles yet"
          body="Add your car or bike by number plate, VIN or model. We will show only what fits it."
          action="Add vehicle"
          onAction={() =>
            navigation.navigate('VehicleSearch', { mode: 'plate' })
          }
        />
      ) : (
        <>
          <VehicleHero
            vehicle={current}
            caption="Selected vehicle"
            onPress={() =>
              current &&
              navigation.navigate('VehicleDetail', { vehicle: current })
            }
          />
          <AppText variant="h3" style={styles.section}>
            {t('All vehicles ({n})', { n: vehicles.length })}
          </AppText>
          {vehicles.map(v => {
            const on = v.isDefault;
            return (
              <Card
                key={v.id}
                style={[styles.row, on && styles.rowOn]}
                onPress={() => setDefault(v.id)}
                accessibilityLabel={`${v.brand} ${v.model}${
                  on ? ', selected' : ''
                }`}
              >
                <Icon
                  name={
                    v.type === 'Bike'
                      ? 'bicycle'
                      : v.type === 'Commercial'
                      ? 'bus'
                      : 'car-sport'
                  }
                  size={26}
                  color={on ? colors.text : colors.textSecondary}
                />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">
                    {v.brand} {v.model}
                  </AppText>
                  <AppText variant="small" color={colors.textSecondary}>
                    {v.variant}, {v.year}, {v.fuel}
                  </AppText>
                  {v.plateNumber ? (
                    <View style={styles.plate}>
                      <PlateBadge plate={v.plateNumber} size="sm" />
                    </View>
                  ) : null}
                </View>
                {on ? (
                  <Icon name="checkmark-circle" size={24} color={colors.text} />
                ) : null}
                <IconButton
                  icon="trash-outline"
                  label={`Remove ${v.model}`}
                  size={40}
                  onPress={() => askRemove(v.id, v.model)}
                />
              </Card>
            );
          })}
          <Button
            title="Add another vehicle"
            icon="add"
            variant="outline"
            onPress={() =>
              navigation.navigate('VehicleSearch', { mode: 'plate' })
            }
            style={styles.add}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    marginBottom: spacing.xl,
  },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  rowOn: { borderColor: colors.primary },
  flex: { flex: 1 },
  plate: { marginTop: spacing.sm },
  add: { marginTop: spacing.md },
});
