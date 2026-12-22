import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { AppText, Button, Chip, Header, Input, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { Address } from '../../types/models';
import { isValidPincode } from '../../utils/validators';
import { uid } from '../../services/api/client';

export function AddAddressScreen({ navigation }: ScreenProps<'AddAddress'>) {
  const location = useAppStore(s => s.location);
  const addAddress = useAppStore(s => s.addAddress);
  const [label, setLabel] = useState<Address['label']>('Home');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState(location?.area ?? '');
  const [pincode, setPincode] = useState(location?.pincode ?? '');
  const [city, setCity] = useState(location?.city ?? '');
  const [state, setState] = useState(location?.state ?? '');
  const [isDefault, setIsDefault] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = () => {
    const e: Record<string, string> = {};
    if (line1.trim().length < 3)
      e.line1 = 'Enter house / shop number and street';
    if (!isValidPincode(pincode)) e.pincode = 'Enter a valid 6-digit pincode';
    if (!city.trim()) e.city = 'Enter city';
    setErrors(e);
    if (Object.keys(e).length) return;
    addAddress({
      id: uid('addr'),
      label,
      line1: line1.trim(),
      line2: line2.trim() || undefined,
      pincode,
      city: city.trim(),
      state: state.trim(),
      isDefault,
    });
    navigation.goBack();
  };

  return (
    <Screen
      header={<Header title="Add address" />}
      footer={<Button title="Save address" onPress={save} />}
    >
      <View style={styles.labels}>
        {(['Home', 'Work', 'Other'] as const).map(l => (
          <Chip
            key={l}
            label={l}
            icon={
              l === 'Home' ? 'home' : l === 'Work' ? 'briefcase' : 'location'
            }
            selected={label === l}
            onPress={() => setLabel(l)}
          />
        ))}
      </View>
      <Input
        label="House / shop no., street"
        value={line1}
        onChangeText={setLine1}
        error={errors.line1}
        placeholder="e.g. 12, MG Road"
      />
      <Input
        label="Area / landmark"
        value={line2}
        onChangeText={setLine2}
        placeholder="e.g. near the petrol pump"
      />
      <Input
        label="Pincode"
        value={pincode}
        onChangeText={t => setPincode(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        error={errors.pincode}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Input
            label="City"
            value={city}
            onChangeText={setCity}
            error={errors.city}
          />
        </View>
        <View style={styles.flex}>
          <Input label="State" value={state} onChangeText={setState} />
        </View>
      </View>
      <View style={styles.switchRow}>
        <AppText variant="bodyStrong" style={styles.flex}>
          Make this my default address
        </AppText>
        <Switch
          value={isDefault}
          onValueChange={setIsDefault}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor={colors.surface}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  labels: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
