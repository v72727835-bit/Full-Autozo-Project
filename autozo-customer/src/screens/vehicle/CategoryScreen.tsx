import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  FitmentList,
  Header,
  Icon,
  PlateBadge,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { categoryById } from '../../mocks/catalog';
import { useDefaultVehicle } from '../../store/useAppStore';
import { useSelection } from '../../utils/useSelection';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

export function CategoryScreen({ route, navigation }: ScreenProps<'Category'>) {
  const t = useT();
  const category = categoryById(route.params.categoryId);
  const fallback = useDefaultVehicle();
  const vehicle = route.params.vehicle ?? fallback;
  const sel = useSelection();

  return (
    <Screen
      header={<Header title={category.name} />}
      footer={
        vehicle ? (
          sel.count ? (
            <Button
              title={t('Get quotes for {n} · from {amount}', {
                n: sel.count,
                amount: formatINR(sel.estimate),
              })}
              iconRight="arrow-forward"
              onPress={() =>
                navigation.navigate('CreateInquiry', {
                  categoryId: category.id,
                  vehicle,
                  items: sel.items,
                })
              }
            />
          ) : (
            <Button
              title="Describe what you need"
              variant="outline"
              icon="create-outline"
              onPress={() =>
                navigation.navigate('CreateInquiry', {
                  categoryId: category.id,
                  vehicle,
                })
              }
            />
          )
        ) : undefined
      }
    >
      <View style={styles.intro}>
        <View style={[styles.icon, { backgroundColor: category.tint }]}>
          <Icon name={category.icon} size={26} color={colors.textOnLight} />
        </View>
        <AppText
          variant="body"
          color={colors.textSecondary}
          style={styles.flex}
        >
          {category.description}
        </AppText>
      </View>

      {vehicle ? (
        <Card
          tone="alt"
          style={styles.vehicle}
          onPress={() => navigation.navigate('Main', { screen: 'Garage' })}
          accessibilityLabel="Change vehicle"
        >
          <Icon name="car-sport" size={22} color={colors.violet} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">
              {vehicle.brand} {vehicle.model}
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {vehicle.variant} · {vehicle.year} · {vehicle.fuel}
            </AppText>
          </View>
          {vehicle.plateNumber ? (
            <PlateBadge plate={vehicle.plateNumber} size="sm" />
          ) : (
            <AppText variant="smallStrong" color={colors.violet}>
              Change
            </AppText>
          )}
        </Card>
      ) : (
        <Card tone="alt" style={styles.noVehicle}>
          <AppText variant="h3">Which vehicle is it for?</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            Add your vehicle so we show only what fits.
          </AppText>
          <Button
            title="Add vehicle"
            icon="add"
            size="md"
            onPress={() =>
              navigation.navigate('VehicleSearch', { mode: 'plate' })
            }
            style={styles.addBtn}
          />
        </Card>
      )}

      {vehicle ? (
        <FitmentList
          vehicle={vehicle}
          categoryId={category.id}
          selected={sel.selected}
          onToggle={sel.toggle}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  vehicle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  noVehicle: { gap: 4 },
  addBtn: { marginTop: spacing.md },
});
