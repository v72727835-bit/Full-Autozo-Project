import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Divider,
  Header,
  Icon,
  Input,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { detectLocation, lookupPincode } from '../../services/location.service';
import { useAppStore } from '../../store/useAppStore';
import { GeoLocation } from '../../types/models';
import { isValidPincode } from '../../utils/validators';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'SetupLocation' | 'LocationSetup'
>;

export function LocationSetupScreen({ route, navigation }: Props) {
  const t = useT();
  const mode = route.name === 'SetupLocation' ? 'onboarding' : 'change';
  const saved = useAppStore(s => s.location);
  const setLocation = useAppStore(s => s.setLocation);
  const [place, setPlace] = useState<GeoLocation | null>(
    mode === 'change' ? saved : null,
  );
  const [detecting, setDetecting] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const detect = async () => {
    setDetecting(true);
    setGpsError(null);
    try {
      const loc = await detectLocation();
      setPlace(loc);
      setPin(loc.pincode);
    } catch (e: any) {
      setGpsError(
        `${
          e?.message ?? 'Could not get location'
        }. You can type your pincode below.`,
      );
    } finally {
      setDetecting(false);
    }
  };

  const usePin = async () => {
    if (!isValidPincode(pin))
      return setPinError('Enter a valid 6-digit pincode');
    setPinLoading(true);
    setPinError(null);
    try {
      setPlace(await lookupPincode(pin));
    } catch (e: any) {
      setPinError(e?.message ?? 'Pincode not found');
    } finally {
      setPinLoading(false);
    }
  };

  const confirm = () => {
    if (!place) return;
    setLocation(place);
    if (mode === 'change') navigation.goBack();
    // onboarding: root navigator switches to the Gateway screen once location is saved
  };

  return (
    <Screen
      header={mode === 'change' ? <Header title="Your location" /> : undefined}
      footer={
        <Button
          title={
            place
              ? t('Continue with {pin}', { pin: place.pincode })
              : 'Continue'
          }
          disabled={!place}
          onPress={confirm}
        />
      }
    >
      {mode === 'onboarding' ? (
        <>
          <AppText variant="h1" style={styles.title}>
            Where is your vehicle?
          </AppText>
          <AppText
            variant="body"
            color={colors.textSecondary}
            style={styles.sub}
          >
            We show parts, garages and help available near this pincode.
          </AppText>
        </>
      ) : null}

      <Card
        style={styles.gpsCard}
        onPress={detecting ? undefined : detect}
        accessibilityLabel="Use my current location"
      >
        <View style={styles.gpsIcon}>
          {detecting ? (
            <ActivityIndicator color={colors.textOnLight} />
          ) : (
            <Icon name="locate" size={24} color={colors.textOnLight} />
          )}
        </View>
        <View style={styles.flex}>
          <AppText variant="h3">
            {detecting ? 'Finding you…' : 'Use my current location'}
          </AppText>
          <AppText variant="small" color={colors.textSecondary}>
            GPS fills pincode, area and city for you
          </AppText>
        </View>
        <Icon name="chevron-forward" size={20} color={colors.textMuted} />
      </Card>
      {gpsError ? (
        <AppText variant="small" color={colors.warning} style={styles.gpsErr}>
          {gpsError}
        </AppText>
      ) : null}

      <View style={styles.orRow}>
        <Divider />
        <AppText variant="caption" color={colors.textMuted} style={styles.or}>
          OR ENTER PINCODE
        </AppText>
      </View>

      <Input
        value={pin}
        onChangeText={v => {
          setPin(v.replace(/\D/g, '').slice(0, 6));
          setPinError(null);
        }}
        placeholder="6-digit pincode"
        keyboardType="number-pad"
        maxLength={6}
        icon="location"
        error={pinError}
        returnKeyType="search"
        onSubmitEditing={usePin}
        right={
          <Button
            title="Check"
            size="sm"
            variant="light"
            fullWidth={false}
            loading={pinLoading}
            disabled={pin.length !== 6}
            onPress={usePin}
          />
        }
        accessibilityLabel="Pincode"
      />

      {place ? (
        <Card tone="alt" style={styles.result}>
          <View style={styles.resultHead}>
            <Icon name="checkmark-circle" size={22} color={colors.success} />
            <AppText variant="bodyStrong">
              {place.source === 'gps' ? 'Location found' : 'Pincode found'}
            </AppText>
          </View>
          <Row label="Pincode" value={place.pincode} />
          <Row label="Area" value={place.area || '—'} />
          <Row label="City" value={place.city || '—'} />
          <Row label="State" value={place.state || '—'} />
        </Card>
      ) : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kv}>
      <AppText variant="small" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.xxl },
  sub: { marginTop: spacing.sm },
  gpsCard: {
    marginTop: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  gpsIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsErr: { marginTop: spacing.sm },
  flex: { flex: 1 },
  orRow: { marginVertical: spacing.xl, justifyContent: 'center' },
  or: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.md,
  },
  result: { gap: spacing.sm },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  kv: { flexDirection: 'row', justifyContent: 'space-between' },
});
