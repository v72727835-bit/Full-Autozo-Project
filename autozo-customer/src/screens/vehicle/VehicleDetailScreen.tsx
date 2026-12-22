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
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { categoryById } from '../../data/catalog';
import { useCategories } from '../../services/live';
import { CategoryId } from '../../types/models';
import { useSelection } from '../../utils/useSelection';
import { useT } from '../../i18n';

/** The chosen vehicle, and what can be asked for it. */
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
  const shopCategories = useCategories().filter(
    c => c.kind === 'product' || c.kind === 'service',
  );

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
            title={t('Get quotes for {n}', { n: sel.count })}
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
            ? 'Matched by number plate'
            : vehicle.vin
            ? 'Matched by VIN'
            : 'Selected model'
        }
      />

      <View style={styles.stats}>
        {vehicle.engine ? (
          <Stat
            label="Engine"
            value={vehicle.engine.split(' ')[0]}
            unit={vehicle.engine.split(' ').slice(1).join(' ')}
          />
        ) : null}
        <Stat label="Fuel" value={vehicle.fuel} />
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
        {t('What does your {model} need?', { model: vehicle.model })}
      </AppText>
      <AppText variant="small" color={colors.textSecondary} style={styles.hint}>
        Pick one or more, then get prices from shops near you. They check that
        it fits before they quote.
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cats}
        style={styles.catScroll}
      >
        {shopCategories.map(c => (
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
