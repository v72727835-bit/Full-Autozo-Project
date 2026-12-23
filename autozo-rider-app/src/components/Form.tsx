import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { useT } from '../i18n';
import type { BankForm } from '../services/rider';
import type { VehicleType } from '../types';
import { digitsOnly, Errors } from '../utils/validators';
import { VEHICLES } from '../utils/labels';
import { AppText } from './AppText';
import { Card } from './Card';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Input } from './Input';
import { Switch } from './Switch';

const AREAS = [5, 10, 15, 20, 30, 40, 50];

/** How far the rider goes for a pickup. Big targets work better with gloves than a slider. */
export function RadiusPicker({
  km,
  onChange,
}: {
  km: number;
  onChange: (km: number) => void;
}) {
  const t = useT();
  const all = [...new Set([...AREAS, km])].sort((a, b) => a - b);
  return (
    <View style={styles.chips}>
      {all.map(n => (
        <Chip
          key={n}
          label={t('{km} km', { km: n })}
          selected={n === km}
          onPress={() => onChange(n)}
        />
      ))}
    </View>
  );
}

export function VehicleTypes({
  value,
  onChange,
}: {
  value: VehicleType;
  onChange: (v: VehicleType) => void;
}) {
  return (
    <View style={styles.types}>
      {VEHICLES.map(v => {
        const on = v.type === value;
        return (
          <Card
            key={v.type}
            onPress={() => onChange(v.type)}
            style={[styles.type, on && styles.typeOn]}
          >
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{v.type}</AppText>
              <AppText variant="small" color={colors.textSecondary}>
                {v.note}
              </AppText>
            </View>
            <Icon
              name={on ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={on ? colors.text : colors.border}
            />
          </Card>
        );
      })}
    </View>
  );
}

export function BankFields({
  value,
  onChange,
  errors,
}: {
  value: BankForm;
  onChange: (b: BankForm) => void;
  errors: Errors<'holder' | 'bank' | 'account' | 'ifsc'>;
}) {
  const set = (b: Partial<BankForm>) => onChange({ ...value, ...b });
  return (
    <View>
      <Input
        label="Account holder name"
        value={value.holder}
        onChangeText={holder => set({ holder })}
        autoCapitalize="words"
        error={errors.holder}
      />
      <Input
        label="Bank name"
        value={value.bank}
        onChangeText={bank => set({ bank })}
        autoCapitalize="words"
        error={errors.bank}
      />
      <Input
        label="Account number"
        value={value.account}
        onChangeText={v => set({ account: digitsOnly(v) })}
        keyboardType="number-pad"
        maxLength={18}
        error={errors.account}
      />
      <Input
        label="IFSC"
        value={value.ifsc}
        onChangeText={v => set({ ifsc: v.toUpperCase().trim() })}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={11}
        error={errors.ifsc}
      />
      <Switch
        value={value.autoUpdate}
        onChange={autoUpdate => set({ autoUpdate })}
        label="Send my payouts to this account automatically"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  types: { gap: spacing.sm },
  type: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
  },
  typeOn: { borderColor: colors.selected },
});
