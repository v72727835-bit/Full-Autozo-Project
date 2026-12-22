import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Header,
  Icon,
  InfoBanner,
  Input,
  PlateBadge,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { DocumentCategory } from '../../types/models';
import {
  categoryById,
  DEALER_SERVICES,
  FINANCE_SERVICES,
  INSURANCE_SERVICES,
  RTO_SERVICES,
  WARRANTY_PLANS,
} from '../../data/catalog';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { createInquiry } from '../../services/marketplace.service';

const CONFIG: Record<DocumentCategory, { options: string[]; docs: string[] }> =
  {
    rto: {
      options: RTO_SERVICES,
      docs: [
        'RC (registration certificate)',
        'Aadhaar of owner',
        'Insurance copy',
        'PUC certificate',
      ],
    },
    insurance: {
      options: INSURANCE_SERVICES,
      docs: [
        'RC',
        'Previous policy (if any)',
        'Photos of vehicle for a lapsed policy',
      ],
    },
    warranty: {
      options: WARRANTY_PLANS,
      docs: ['RC', 'Service history', 'Odometer photo'],
    },
    finance: {
      options: FINANCE_SERVICES,
      docs: [
        'Aadhaar and PAN',
        'Bank statement of 6 months',
        'Salary slip or ITR',
      ],
    },
    dealer: {
      options: DEALER_SERVICES,
      docs: ['Aadhaar and PAN', 'RC, if you sell or exchange your vehicle'],
    },
  };

/** RTO, insurance, warranty, finance and dealers: paperwork-style services handled by partners. */
export function DocumentServiceScreen({
  route,
  navigation,
}: ScreenProps<'DocumentService'>) {
  const { categoryId } = route.params;
  const category = categoryById(categoryId);
  const cfg = CONFIG[categoryId];
  const vehicle = useDefaultVehicle();
  const location = useAppStore(s => s.location);
  const [choice, setChoice] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!vehicle)
      return navigation.navigate('VehicleSearch', { mode: 'plate' });
    if (!choice) return setError('Choose a service');
    setLoading(true);
    try {
      const inq = await createInquiry({
        categoryId,
        vehicle,
        items: [],
        note: [choice, note.trim()].filter(Boolean).join(', '),
        fulfilment: 'at_location',
        location,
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
      header={<Header title={category.name} />}
      footer={
        <Button
          title={vehicle ? 'Get quotes' : 'Add vehicle to continue'}
          variant={vehicle ? 'primary' : 'outline'}
          onPress={send}
          loading={loading}
        />
      }
    >
      <AppText variant="body" color={colors.textSecondary} style={styles.intro}>
        {category.description}
      </AppText>

      {vehicle ? (
        <Card tone="alt" style={styles.vehicle}>
          <Icon name="car-sport" size={22} color={colors.text} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">
              {vehicle.brand} {vehicle.model}
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {vehicle.year}, {vehicle.fuel}
            </AppText>
          </View>
          <PlateBadge plate={vehicle.plateNumber} size="sm" />
        </Card>
      ) : null}

      <AppText variant="h3" style={styles.section}>
        Choose service
      </AppText>
      {cfg.options.map(o => {
        const on = choice === o;
        return (
          <Pressable
            key={o}
            onPress={() => {
              setChoice(o);
              setError(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.option, on && styles.optionOn]}
          >
            <AppText variant="bodyStrong" style={styles.flex}>
              {o}
            </AppText>
            <View style={[styles.radio, on && styles.radioOn]}>
              {on ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}
      {error ? (
        <AppText variant="small" color={colors.danger}>
          {error}
        </AppText>
      ) : null}

      <Input
        label="Note for partner (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Anything they should know"
        multiline
        style={styles.textarea}
        textAlignVertical="top"
      />

      <Card tone="outline" style={styles.docs}>
        <AppText variant="bodyStrong">Keep these ready</AppText>
        {cfg.docs.map(d => (
          <View key={d} style={styles.doc}>
            <Icon
              name="document-attach-outline"
              size={16}
              color={colors.textSecondary}
            />
            <AppText variant="small" color={colors.textSecondary}>
              {d}
            </AppText>
          </View>
        ))}
      </Card>
      <InfoBanner text="The partner you book will ask for these documents inside the booking chat." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: spacing.sm },
  vehicle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  flex: { flex: 1 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  optionOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  textarea: { minHeight: 80 },
  docs: { gap: spacing.sm, marginBottom: spacing.md },
  doc: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
