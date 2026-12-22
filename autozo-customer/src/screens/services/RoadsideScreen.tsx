import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Header,
  Icon,
  Input,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { ROADSIDE_PROBLEMS } from '../../data/catalog';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { createInquiry } from '../../services/marketplace.service';
import { detectLocation } from '../../services/location.service';
import { useT } from '../../i18n';

/** Towing & roadside help, e.g. vehicle stopped on a flyover. Uses live GPS so help finds the exact spot. */
export function RoadsideScreen({ navigation }: ScreenProps<'Roadside'>) {
  const t = useT();
  const vehicle = useDefaultVehicle();
  const saved = useAppStore(s => s.location);
  const setLocation = useAppStore(s => s.setLocation);
  const [problem, setProblem] = useState<string | null>(null);
  const [landmark, setLandmark] = useState('');
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshGps = async () => {
    setLocating(true);
    try {
      setLocation(await detectLocation());
    } catch (e: any) {
      setError(e?.message ?? 'Could not get location');
    } finally {
      setLocating(false);
    }
  };

  const request = async () => {
    if (!vehicle)
      return navigation.navigate('VehicleSearch', { mode: 'plate' });
    if (!problem) return setError('Choose what happened');
    setLoading(true);
    setError(null);
    try {
      const label =
        ROADSIDE_PROBLEMS.find(p => p.id === problem)?.label ?? problem;
      const inq = await createInquiry({
        categoryId: 'towing',
        vehicle,
        items: [],
        note: `${label}${landmark ? `, Near ${landmark}` : ''}`,
        fulfilment: 'at_location',
        location: saved,
      });
      navigation.replace('Quotes', { inquiryId: inq.id });
    } catch (e: any) {
      setError(e?.message ?? 'Could not send request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      header={<Header title="Roadside help" />}
      footer={
        <Button
          title={vehicle ? 'Request help now' : 'Add vehicle to continue'}
          icon="flash"
          variant={vehicle ? 'primary' : 'outline'}
          onPress={request}
          loading={loading}
        />
      }
    >
      <View style={styles.alert}>
        <Icon name="warning" size={28} color={colors.danger} />
        <View style={styles.flex}>
          <AppText variant="h3">Stay safe first</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            Turn on hazard lights and move to the side if you can.
          </AppText>
        </View>
      </View>

      <AppText variant="h3" style={styles.section}>
        What happened?
      </AppText>
      <View style={styles.grid}>
        {ROADSIDE_PROBLEMS.map(p => {
          const on = problem === p.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                setProblem(p.id);
                setError(null);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.tile, on && styles.tileOn]}
            >
              <Icon
                name={p.icon}
                size={26}
                color={on ? colors.onSelected : colors.text}
              />
              <AppText
                variant="smallStrong"
                align="center"
                color={on ? colors.onSelected : colors.text}
              >
                {p.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <AppText variant="small" color={colors.danger} style={styles.err}>
          {error}
        </AppText>
      ) : null}

      <AppText variant="h3" style={styles.section}>
        Your location
      </AppText>
      <Card tone="alt" style={styles.loc}>
        <Icon name="navigate" size={22} color={colors.text} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">
            {saved
              ? `${saved.area || saved.city}, ${saved.pincode}`
              : 'Location not set'}
          </AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {saved?.source === 'gps'
              ? 'Your exact spot from GPS'
              : 'Only the pincode. Tap Refresh so the helper finds your exact spot.'}
          </AppText>
        </View>
        <Button
          title={locating ? '' : 'Refresh'}
          size="sm"
          variant="light"
          fullWidth={false}
          loading={locating}
          onPress={refreshGps}
        />
      </Card>
      <Input
        label="Landmark (optional)"
        value={landmark}
        onChangeText={setLandmark}
        placeholder="e.g. on the flyover near the toll plaza"
        icon="flag-outline"
      />

      {vehicle ? (
        <AppText variant="small" color={colors.textSecondary}>
          {t('For {vehicle}', {
            vehicle: `${vehicle.brand} ${vehicle.model}${
              vehicle.plateNumber ? ` (${vehicle.plateNumber})` : ''
            }`,
          })}
        </AppText>
      ) : null}

      <Pressable
        onPress={() => Linking.openURL('tel:112')}
        style={styles.emergency}
        accessibilityRole="button"
        accessibilityLabel="Call 112 emergency"
      >
        <Icon name="call" size={18} color={colors.danger} />
        <AppText variant="bodyStrong" color={colors.danger}>
          Accident or injury? Call 112
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  flex: { flex: 1 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: {
    width: '30.5%',
    minHeight: 96,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  tileOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  err: { marginTop: spacing.sm },
  loc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  emergency: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
  },
});
