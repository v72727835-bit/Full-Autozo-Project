import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import {
  AppText,
  BankFields,
  Button,
  Card,
  Divider,
  DocumentRow,
  Header,
  InfoBanner,
  Input,
  RadiusPicker,
  Screen,
  VehicleTypes,
} from '../components';
import { colors, spacing } from '../theme';
import { EMPTY_DRAFT, useStore } from '../store';
import { register, upload } from '../services/rider';
import { logOut } from '../services/session';
import { placeFromGps } from '../services/location';
import { useT } from '../i18n';
import {
  bankErrors,
  digitsOnly,
  isValidPincode,
  isValidPlate,
} from '../utils/validators';
import { DOCUMENTS } from '../utils/labels';

const STEPS = ['You and your vehicle', 'Documents', 'Bank account'];

export function RegisterScreen() {
  const t = useT();
  const d = useStore(s => s.draft);
  const set = useStore(s => s.setDraft);
  const [bank, setBank] = useState({
    holder: d.name,
    bank: '',
    account: '',
    ifsc: '',
    autoUpdate: true,
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');

  const find = useCallback(async () => {
    setFinding(true);
    const p = await placeFromGps();
    setFinding(false);
    if (!p) return false;
    set({
      pincode: p.pincode,
      city: p.city,
      baseArea: useStore.getState().draft.baseArea || p.area,
      at: { lat: p.lat, lng: p.lng },
      atPincode: p.pincode,
    });
    return true;
  }, [set]);

  useEffect(() => {
    if (!useStore.getState().draft.pincode) find();
  }, [find]);

  const back = useCallback(() => {
    if (d.step) set({ step: d.step - 1 });
    else logOut();
    return true;
  }, [d.step, set]);
  useEffect(() => {
    const phone = BackHandler.addEventListener('hardwareBackPress', back);
    return () => phone.remove();
  }, [back]);

  const you: Partial<
    Record<'name' | 'model' | 'plate' | 'area' | 'pincode', string>
  > = {};
  if (d.name.trim().length < 3) you.name = 'Enter your full name';
  if (d.vehicleModel.trim().length < 2) you.model = 'Enter the vehicle model';
  if (!isValidPlate(d.plate))
    you.plate = 'Number plate looks like UP65 AB 1234';
  if (d.baseArea.trim().length < 3) you.area = 'Enter the area you start from';
  if (!isValidPincode(d.pincode)) you.pincode = 'Pincode has 6 digits';
  const missing = DOCUMENTS.filter(x => !d.documents[x.id]);
  const money = bankErrors(bank);
  const wrong = [
    Object.keys(you).length,
    missing.length,
    Object.keys(money).length,
  ][d.step];

  const next = async () => {
    setError('');
    setTried(!!wrong);
    if (wrong) return;
    if (d.step < 2) return set({ step: d.step + 1 });
    setBusy(true);
    try {
      await register(d, bank);
      set(EMPTY_DRAFT);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen
      step={d.step}
      header={
        <Header
          title={STEPS[d.step]}
          subtitle={t('Step {n} of {all}', { n: d.step + 1, all: 3 })}
          onBack={back}
        />
      }
      footer={
        <>
          {tried && wrong ? (
            <AppText
              variant="small"
              color={colors.danger}
              style={styles.problem}
            >
              Please fill in the marked fields.
            </AppText>
          ) : null}
          {error ? (
            <AppText
              variant="small"
              color={colors.danger}
              style={styles.problem}
            >
              {error}
            </AppText>
          ) : null}
          <Button
            title={d.step < 2 ? 'Continue' : 'Send for approval'}
            onPress={next}
            loading={busy}
          />
        </>
      }
    >
      {d.step === 0 ? (
        <View>
          <Input
            label="Full name, as on your driving licence"
            value={d.name}
            onChangeText={name => set({ name })}
            autoCapitalize="words"
            autoComplete="name"
            error={tried ? you.name : null}
          />
          <AppText variant="smallStrong" color={colors.textSecondary}>
            Vehicle
          </AppText>
          <View style={styles.gap}>
            <VehicleTypes
              value={d.vehicleType}
              onChange={vehicleType => set({ vehicleType })}
            />
          </View>
          <Input
            label="Vehicle model"
            value={d.vehicleModel}
            onChangeText={vehicleModel => set({ vehicleModel })}
            autoCapitalize="words"
            error={tried ? you.model : null}
          />
          <Input
            label="Number plate"
            value={d.plate}
            onChangeText={v => set({ plate: v.toUpperCase() })}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={14}
            error={tried ? you.plate : null}
          />
          <Input
            label="Pincode where you start"
            value={d.pincode}
            onChangeText={v => set({ pincode: digitsOnly(v) })}
            keyboardType="number-pad"
            maxLength={6}
            error={tried ? you.pincode : null}
            hint={d.city && d.pincode === d.atPincode ? d.city : undefined}
            right={
              <Button
                title="Use GPS"
                variant="ghost"
                size="sm"
                loading={finding}
                onPress={find}
              />
            }
          />
          <Input
            label="Area you start from"
            value={d.baseArea}
            onChangeText={baseArea => set({ baseArea })}
            autoCapitalize="words"
            error={tried ? you.area : null}
          />
          <AppText variant="smallStrong" color={colors.textSecondary}>
            How far you go for a pickup
          </AppText>
          <View style={styles.gap}>
            <RadiusPicker
              km={d.serviceRadiusKm}
              onChange={serviceRadiusKm => set({ serviceRadiusKm })}
            />
          </View>
        </View>
      ) : d.step === 1 ? (
        <>
          <InfoBanner text="Take a clear photo of each paper. Only our team sees them, to check your registration." />
          <Card>
            {DOCUMENTS.map((x, i) => (
              <View key={x.id}>
                {i ? <Divider /> : null}
                <DocumentRow
                  name={x.name}
                  file={d.documents[x.id]?.name}
                  error={tried && !d.documents[x.id] ? 'Needed' : undefined}
                  onPick={async (uri, name) => {
                    const f = await upload(uri, name);
                    if (f)
                      set({
                        documents: {
                          ...useStore.getState().draft.documents,
                          [x.id]: f,
                        },
                      });
                  }}
                />
              </View>
            ))}
          </Card>
        </>
      ) : (
        <>
          <AppText color={colors.textSecondary}>
            Your delivery fees are paid to this account.
          </AppText>
          <BankFields
            value={bank}
            onChange={setBank}
            errors={tried ? money : {}}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: spacing.sm, marginBottom: spacing.lg },
  problem: { marginBottom: spacing.sm },
});
