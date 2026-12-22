import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Vehicle } from '../types/models';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { PlateBadge } from './PlateBadge';

/** The customer's vehicle, led by its number plate. */
export function VehicleHero({
  vehicle,
  onPress,
  onAction,
  actionIcon = 'swap-horizontal',
  caption = 'Your vehicle',
}: {
  vehicle: Vehicle | null;
  onPress?: () => void;
  onAction?: () => void;
  actionIcon?: string;
  caption?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {vehicle ? (
        <>
          <View style={styles.head}>
            <AppText
              variant="small"
              color={colors.textSecondary}
              style={styles.flex}
            >
              {caption}
            </AppText>
            {onAction ? (
              <Pressable
                onPress={onAction}
                style={styles.action}
                accessibilityRole="button"
                accessibilityLabel="Change vehicle"
                hitSlop={12}
              >
                <Icon name={actionIcon} size={18} color={colors.link} />
                <AppText variant="smallStrong" color={colors.link}>
                  Change
                </AppText>
              </Pressable>
            ) : null}
          </View>
          {vehicle.plateNumber ? (
            <PlateBadge plate={vehicle.plateNumber} size="lg" />
          ) : null}
          <AppText variant="h1" numberOfLines={1} style={styles.model}>
            {vehicle.brand} {vehicle.model}
          </AppText>
          <AppText color={colors.textSecondary} numberOfLines={1}>
            {vehicle.variant}, {vehicle.fuel}, {vehicle.year}
          </AppText>
        </>
      ) : (
        <View style={styles.empty}>
          <View style={styles.flex}>
            <AppText variant="h2">Add your vehicle</AppText>
            <AppText color={colors.textSecondary}>
              We will show only the parts and services that fit it.
            </AppText>
          </View>
          <View style={styles.add}>
            <Icon name="add" size={26} color={colors.onPrimary} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.surfaceAlt },
  flex: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  model: { marginTop: spacing.md },
  empty: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  add: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
