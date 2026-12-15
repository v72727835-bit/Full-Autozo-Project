import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Vehicle } from '../types/models';
import { colors, heroGradient, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Gradient } from './Gradient';
import { Icon } from './Icon';
import { PlateBadge } from './PlateBadge';

/** The gradient hero card from the reference, showing the customer's vehicle. */
export function VehicleHero({
  vehicle,
  onPress,
  onAction,
  actionIcon = 'swap-horizontal',
  caption = 'YOUR VEHICLE',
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
      style={({ pressed }) => [
        styles.card,
        { transform: [{ scale: pressed ? 0.99 : 1 }] },
      ]}
    >
      <Gradient colors={heroGradient} angle="horizontal" />
      {vehicle ? (
        <>
          <View style={styles.head}>
            <AppText variant="caption" color={colors.textOnLightSecondary}>
              {caption}
            </AppText>
            <View style={styles.info}>
              <AppText variant="caption" color={colors.text}>
                {vehicle.year}
              </AppText>
            </View>
          </View>
          <AppText
            variant="display"
            color={colors.textOnLight}
            numberOfLines={1}
            style={styles.model}
          >
            {vehicle.model}
          </AppText>
          <AppText
            variant="bodyStrong"
            color={colors.textOnLightSecondary}
            numberOfLines={1}
          >
            {vehicle.brand} · {vehicle.variant} · {vehicle.fuel}
          </AppText>
          <View style={styles.bottom}>
            {onAction ? (
              <Pressable
                onPress={onAction}
                style={styles.action}
                accessibilityRole="button"
                accessibilityLabel="Change vehicle"
                hitSlop={6}
              >
                <Icon name={actionIcon} size={22} color={colors.text} />
              </Pressable>
            ) : null}
            {vehicle.plateNumber ? (
              <PlateBadge plate={vehicle.plateNumber} size="sm" />
            ) : null}
          </View>
          <View style={styles.car} pointerEvents="none">
            <Icon
              name={
                vehicle.type === 'Bike'
                  ? 'bicycle'
                  : vehicle.type === 'Commercial'
                  ? 'bus'
                  : 'car-sport'
              }
              size={112}
              color="rgba(11,11,18,0.82)"
            />
          </View>
        </>
      ) : (
        <>
          <AppText variant="caption" color={colors.textOnLightSecondary}>
            GET STARTED
          </AppText>
          <AppText variant="h1" color={colors.textOnLight} style={styles.model}>
            Add your vehicle
          </AppText>
          <AppText
            variant="body"
            color={colors.textOnLightSecondary}
            style={styles.emptyBody}
          >
            We will show only the parts and services that fit it.
          </AppText>
          <View style={styles.bottom}>
            <View style={styles.action}>
              <Icon name="add" size={24} color={colors.text} />
            </View>
          </View>
          <View style={styles.car} pointerEvents="none">
            <Icon name="car-sport" size={112} color="rgba(11,11,18,0.82)" />
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    overflow: 'hidden',
    minHeight: 196,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  info: {
    backgroundColor: colors.bg,
    height: 26,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  model: { marginTop: spacing.sm, maxWidth: '70%' },
  emptyBody: { maxWidth: '62%', marginTop: 2 },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 'auto',
    paddingTop: spacing.lg,
  },
  action: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  car: { position: 'absolute', right: 8, bottom: 18 },
});
