import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Chip,
  FitmentList,
  Header,
  IconButton,
  Screen,
  Stat,
  VehicleHero,
} from '../../components';
import { colors, palette, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { CATEGORIES, categoryById } from '../../mocks/catalog';
import { CategoryId } from '../../types/models';
import { useSelection } from '../../utils/useSelection';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

const SHOP_CATEGORIES = CATEGORIES.filter(
  c => c.kind === 'product' || c.kind === 'service',
);

/** Search result: the decoded vehicle and everything that fits it. */
export function VehicleDetailScreen({
  route,
  navigation,
}: ScreenProps<'VehicleDetail'>) {
  const t = useT();
  const { vehicle } = route.params;
  const saved = useAppStore(s => s.vehicles.some(v => v.id === vehicle.id));
  const saveVehicle = useAppStore(s => s.saveVehicle);
  const [cat, setCat] = useState<CategoryId>('spare_parts');
  const sel = useSelection();

  const changeCat = (c: CategoryId) => {
    setCat(c);
    sel.clear();
  };

  return (
    <Screen
      header={
        <Header
          title="Vehicle found"
          right={
            <IconButton
              icon={saved ? 'bookmark' : 'bookmark-outline'}
              label={saved ? 'Saved' : 'Save vehicle'}
              size={44}
              onPress={() => saveVehicle(vehicle)}
            />
          }
        />
      }
      footer={
        sel.count ? (
          <Button
            title={t('Get quotes for {n} · from {amount}', {
              n: sel.count,
              amount: formatINR(sel.estimate),
            })}
            iconRight="arrow-forward"
            onPress={() =>
              navigation.navigate('CreateInquiry', {
                categoryId: cat,
                vehicle,
                items: sel.items,
              })
            }
          />
        ) : (
          <Button
            title={t('Ask for {x} quotes', { x: t(categoryById(cat).short) })}
            variant="outline"
            onPress={() =>
              navigation.navigate('CreateInquiry', { categoryId: cat, vehicle })
            }
          />
        )
      }
    >
      <VehicleHero
        vehicle={vehicle}
        caption={
          vehicle.plateNumber
            ? 'MATCHED BY NUMBER PLATE'
            : vehicle.vin
            ? 'MATCHED BY VIN'
            : 'SELECTED MODEL'
        }
      />

      <View style={styles.stats}>
        <Stat
          label="Engine"
          value={vehicle.engine.split(' ')[0]}
          unit={vehicle.engine.split(' ').slice(1).join(' ')}
          tint={palette.lilac}
        />
        <Stat
          label="Gearbox"
          value={vehicle.transmission === 'Automatic' ? 'AT' : 'MT'}
          tint={palette.mint400}
        />
      </View>
      {vehicle.vin ? (
        <AppText
          variant="small"
          color={colors.textSecondary}
          style={styles.vin}
        >
          VIN {vehicle.vin}
        </AppText>
      ) : null}

      {!saved ? (
        <Button
          title="Save to my vehicles"
          icon="add-circle"
          variant="light"
          size="md"
          onPress={() => saveVehicle(vehicle, true)}
          style={styles.save}
        />
      ) : null}

      <AppText variant="h2" style={styles.section}>
        {t('Fits your {model}', { model: vehicle.model })}
      </AppText>
      <AppText variant="small" color={colors.textSecondary} style={styles.hint}>
        Tap items to select them, then get quotes from nearby partners.
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cats}
        style={styles.catScroll}
      >
        {SHOP_CATEGORIES.map(c => (
          <Chip
            key={c.id}
            label={c.short}
            icon={c.icon}
            selected={cat === c.id}
            onPress={() => changeCat(c.id)}
          />
        ))}
      </ScrollView>
      <FitmentList
        vehicle={vehicle}
        categoryId={cat}
        selected={sel.selected}
        onToggle={sel.toggle}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  vin: { marginTop: spacing.sm, letterSpacing: 1 },
  save: { marginTop: spacing.lg },
  section: { marginTop: spacing.xxl },
  hint: { marginTop: 4, marginBottom: spacing.md },
  catScroll: { marginHorizontal: -20, marginBottom: spacing.md },
  cats: { gap: spacing.sm, paddingHorizontal: 20 },
});
