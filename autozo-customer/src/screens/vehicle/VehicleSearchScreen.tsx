import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Chip,
  ErrorState,
  Header,
  Icon,
  InfoBanner,
  Input,
  LoadingState,
  Screen,
  SegmentedTabs,
  Monogram,
  PlateStrip,
} from '../../components';
import { colors, radius, spacing, typography } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { FuelType, SearchMode, VehicleType } from '../../types/models';
import {
  buildVehicle,
  getBrands,
  lookupByPlate,
  lookupByVin,
  MasterModel,
} from '../../services/vehicle.service';
import { useAsync } from '../../utils/useAsync';
import { cleanPlate, isValidPlate, isValidVin } from '../../utils/validators';
import { formatPlate } from '../../utils/format';

const TABS: { key: SearchMode; label: string; icon: string }[] = [
  { key: 'plate', label: 'Plate', icon: 'card' },
  { key: 'vin', label: 'VIN', icon: 'barcode' },
  { key: 'bmy', label: 'Model', icon: 'list' },
];

export function VehicleSearchScreen({
  route,
  navigation,
}: ScreenProps<'VehicleSearch'>) {
  const [mode, setMode] = useState<SearchMode>(route.params?.mode ?? 'plate');
  const [plate, setPlate] = useState(route.params?.plate ?? '');
  const [step, setStep] = useState('brand');
  return (
    <Screen
      header={<Header title="Find your vehicle" />}
      step={`${mode} ${step}`}
    >
      <SegmentedTabs tabs={TABS} value={mode} onChange={setMode} />
      <View style={styles.body}>
        {mode === 'plate' ? (
          <PlateSearch
            plate={plate}
            setPlate={setPlate}
            onFound={v => navigation.navigate('VehicleDetail', { vehicle: v })}
            onPickModel={() => setMode('bmy')}
          />
        ) : null}
        {mode === 'vin' ? (
          <VinSearch
            onFound={v => navigation.navigate('VehicleDetail', { vehicle: v })}
          />
        ) : null}
        {mode === 'bmy' ? (
          <BrandModelYear
            plate={plate}
            setPlate={setPlate}
            onStep={setStep}
            onDone={v => navigation.navigate('VehicleDetail', { vehicle: v })}
          />
        ) : null}
      </View>
    </Screen>
  );
}

type Found = (v: Awaited<ReturnType<typeof lookupByPlate>>) => void;

function PlateSearch({
  plate,
  setPlate,
  onFound,
  onPickModel,
}: {
  plate: string;
  setPlate: (v: string) => void;
  onFound: Found;
  onPickModel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const search = async () => {
    if (!isValidPlate(plate))
      return setError('Enter a valid number plate, like MH12AB1234');
    setLoading(true);
    setError(null);
    try {
      onFound(await lookupByPlate(plate));
    } catch (e: any) {
      setError(e?.message ?? 'Vehicle not found');
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <AppText variant="h2">Enter number plate</AppText>
      <AppText variant="body" color={colors.textSecondary} style={styles.sub}>
        We will find the brand, model, year and fuel for you.
      </AppText>
      <View style={styles.plateBox}>
        <PlateStrip width={42} font={12} />
        <TextInput
          value={formatPlate(plate)}
          onChangeText={t => {
            setPlate(cleanPlate(t).slice(0, 11));
            setError(null);
          }}
          placeholder="MH 12 AB 1234"
          placeholderTextColor="#8A8A94"
          selectionColor={colors.primary}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          maxLength={14}
          returnKeyType="search"
          onSubmitEditing={search}
          style={styles.plateInput}
          accessibilityLabel="Number plate"
        />
      </View>
      {error ? (
        <AppText variant="small" color={colors.danger} style={styles.err}>
          {error}
        </AppText>
      ) : null}
      <Button
        title="Find vehicle"
        icon="search"
        onPress={search}
        loading={loading}
        disabled={plate.length < 6}
        style={styles.cta}
      />
      {error ? (
        <Button
          title="Pick brand, model and year"
          icon="list"
          variant="outline"
          onPress={onPickModel}
          style={styles.pick}
        />
      ) : null}
    </>
  );
}

function VinSearch({ onFound }: { onFound: Found }) {
  const [vin, setVin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const search = async (value = vin) => {
    if (!isValidVin(value))
      return setError('VIN has 17 letters and digits, without I, O or Q');
    setLoading(true);
    setError(null);
    try {
      onFound(await lookupByVin(value));
    } catch (e: any) {
      setError(e?.message ?? 'Vehicle not found');
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <AppText variant="h2">Enter VIN / chassis number</AppText>
      <AppText variant="body" color={colors.textSecondary} style={styles.sub}>
        The VIN tells us exactly which engine, parts and suppliers fit your
        vehicle.
      </AppText>
      <Input
        value={vin}
        onChangeText={t => {
          setVin(
            t
              .replace(/[^A-Za-z0-9]/g, '')
              .toUpperCase()
              .slice(0, 17),
          );
          setError(null);
        }}
        placeholder="MA3EWDE1S00123456"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus
        maxLength={17}
        error={error}
        icon="barcode-outline"
        big
        returnKeyType="search"
        onSubmitEditing={() => search()}
        right={
          <AppText
            variant="smallStrong"
            color={vin.length === 17 ? colors.success : colors.textMuted}
          >
            {vin.length}/17
          </AppText>
        }
        style={styles.mono}
      />
      <Button
        title="Decode VIN"
        icon="search"
        onPress={() => search()}
        loading={loading}
        disabled={vin.length < 11}
      />
      <Card tone="alt" style={styles.help}>
        <View style={styles.helpHead}>
          <Icon name="help-circle" size={20} color={colors.text} />
          <AppText variant="bodyStrong">Where do I find it?</AppText>
        </View>
        <AppText variant="small" color={colors.textSecondary}>
          On your RC (registration certificate) as “Chassis No.”, at the bottom
          of the windscreen on the driver side, or on a sticker on the driver
          door frame.
        </AppText>
      </Card>
    </>
  );
}

function BrandModelYear({
  plate,
  setPlate,
  onStep,
  onDone,
}: {
  plate: string;
  setPlate: (v: string) => void;
  onStep: (step: string) => void;
  onDone: Found;
}) {
  const { data: brands, loading, error, reload } = useAsync(getBrands, []);
  const [kind, setKind] = useState<VehicleType>('Car');
  const [brand, setBrand] = useState<string | null>(null);
  const [model, setModel] = useState<MasterModel | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [fuel, setFuel] = useState<FuelType | null>(null);
  const [variant, setVariant] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [plateError, setPlateError] = useState<string | null>(null);
  const at = !brand ? 'brand' : !model ? 'model' : 'year';
  useEffect(() => onStep(at), [at, onStep]);

  const models = useMemo(
    () =>
      (brands?.find(b => b.brand === brand)?.models ?? [])
        .filter(m => m.type === kind)
        .sort((a, b) => a.model.localeCompare(b.model)),
    [brands, brand, kind],
  );
  const filteredBrands = useMemo(
    () =>
      (brands ?? []).filter(
        b =>
          b.models.some(m => m.type === kind) &&
          b.brand.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [brands, query, kind],
  );

  if (loading) return <LoadingState label="Loading brands…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const reset = (level: 'brand' | 'model' | 'year') => {
    if (level === 'brand') setBrand(null);
    if (level === 'brand' || level === 'model') setModel(null);
    setYear(null);
    setFuel(null);
    setVariant(null);
  };

  // Some models have no variants in the list.
  const chosenVariant =
    variant ?? (model && !model.variants.length ? '' : null);
  const ready = brand && model && year && fuel && chosenVariant !== null;

  return (
    <>
      <Steps brand={brand} model={model?.model} year={year} onEdit={reset} />

      {!brand ? (
        <>
          <View style={[styles.chips, styles.kinds]}>
            {KINDS.map(k => (
              <Chip
                key={k.type}
                label={k.label}
                selected={kind === k.type}
                onPress={() => setKind(k.type)}
              />
            ))}
          </View>
          <AppText variant="h2" style={styles.stepTitle}>
            Choose brand
          </AppText>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Search brand"
            icon="search"
          />
          <View style={styles.brandGrid}>
            {filteredBrands.map(b => (
              <Pressable
                key={b.brand}
                onPress={() => setBrand(b.brand)}
                style={({ pressed }) => [
                  styles.brand,
                  { opacity: pressed ? 0.8 : 1 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={b.brand}
              >
                <Monogram name={b.brand} />
                <AppText variant="smallStrong" align="center" numberOfLines={2}>
                  {b.brand}
                </AppText>
              </Pressable>
            ))}
          </View>
        </>
      ) : !model ? (
        <>
          <AppText variant="h2" style={styles.stepTitle}>
            Choose model
          </AppText>
          {models.map(m => (
            <Card
              key={m.model}
              onPress={() => setModel(m)}
              style={styles.modelRow}
            >
              <Icon
                name={
                  m.type === 'Bike'
                    ? 'bicycle'
                    : m.type === 'Commercial'
                    ? 'bus'
                    : 'car-sport'
                }
                size={24}
                color={colors.text}
              />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{m.model}</AppText>
                <AppText variant="small" color={colors.textSecondary}>
                  {m.years[m.years.length - 1]} to {m.years[0]},{' '}
                  {m.fuels.join(', ')}
                </AppText>
              </View>
              <Icon name="chevron-forward" size={18} color={colors.textMuted} />
            </Card>
          ))}
        </>
      ) : (
        <>
          <AppText variant="h2" style={styles.stepTitle}>
            Year
          </AppText>
          <View style={styles.chips}>
            {model.years.map(y => (
              <Chip
                key={y}
                label={String(y)}
                selected={year === y}
                onPress={() => setYear(y)}
              />
            ))}
          </View>
          <AppText variant="h2" style={styles.stepTitle}>
            Fuel
          </AppText>
          <View style={styles.chips}>
            {model.fuels.map(f => (
              <Chip
                key={f}
                label={f}
                selected={fuel === f}
                onPress={() => setFuel(f)}
              />
            ))}
          </View>
          {model.variants.length ? (
            <AppText variant="h2" style={styles.stepTitle}>
              Variant
            </AppText>
          ) : null}
          <View style={styles.chips}>
            {model.variants.map(v => (
              <Chip
                key={v}
                label={v}
                selected={variant === v}
                onPress={() => setVariant(v)}
              />
            ))}
          </View>
          <View style={styles.plateField}>
            <Input
              label="Number plate (optional)"
              value={formatPlate(plate)}
              onChangeText={v => {
                setPlate(cleanPlate(v).slice(0, 11));
                setPlateError(null);
              }}
              placeholder="MH 12 AB 1234"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={14}
              error={plateError}
            />
          </View>
          <Button
            title="Show parts & services"
            disabled={!ready}
            onPress={() => {
              if (!ready) return;
              if (plate && !isValidPlate(plate))
                return setPlateError(
                  'Enter a valid number plate, like MH12AB1234',
                );
              onDone(
                buildVehicle(brand, model, year, fuel, chosenVariant, plate),
              );
            }}
            style={styles.cta}
          />
        </>
      )}
      <View style={styles.note}>
        <InfoBanner text="Your vehicle is not in the list? Pick the closest one and write the exact model in your request." />
      </View>
    </>
  );
}

const KINDS: { type: VehicleType; label: string }[] = [
  { type: 'Car', label: 'Car' },
  { type: 'Bike', label: 'Bike or scooter' },
  { type: 'Commercial', label: 'Truck, auto or bus' },
];

function Steps({
  brand,
  model,
  year,
  onEdit,
}: {
  brand: string | null;
  model?: string;
  year: number | null;
  onEdit: (l: 'brand' | 'model' | 'year') => void;
}) {
  const items: {
    key: 'brand' | 'model' | 'year';
    label: string;
    value?: string | null;
  }[] = [
    { key: 'brand', label: 'Brand', value: brand },
    { key: 'model', label: 'Model', value: model },
    { key: 'year', label: 'Year', value: year ? String(year) : null },
  ];
  return (
    <View style={styles.steps}>
      {items.map(s => (
        <Pressable
          key={s.key}
          disabled={!s.value}
          onPress={() => onEdit(s.key)}
          style={[styles.step, s.value ? styles.stepDone : null]}
          accessibilityRole="button"
          accessibilityLabel={`Change ${s.label}`}
        >
          <AppText
            variant="caption"
            color={s.value ? colors.onSelected : colors.textMuted}
          >
            {s.label}
          </AppText>
          <AppText
            variant="smallStrong"
            color={s.value ? colors.onSelected : colors.textMuted}
            numberOfLines={1}
          >
            {s.value ?? 'Choose'}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  plateField: { marginTop: spacing.xl },
  body: { marginTop: spacing.xxl },
  sub: { marginTop: spacing.xs, marginBottom: spacing.xl },
  plateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: '#000000',
  },
  plateInput: {
    flex: 1,
    height: 68,
    ...typography.display,
    lineHeight: undefined,
    paddingHorizontal: spacing.xs,
    paddingVertical: 0,
    color: '#000000',
    letterSpacing: 1,
  },
  err: { marginTop: spacing.sm },
  cta: { marginTop: spacing.xl },
  pick: { marginTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kinds: { marginTop: spacing.lg },
  mono: { letterSpacing: 1.5 },
  help: { marginTop: spacing.xl, gap: spacing.sm },
  helpHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepTitle: { marginTop: spacing.xl, marginBottom: spacing.md },
  brandGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  brand: {
    width: '30.5%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 100,
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  flex: { flex: 1 },
  steps: { flexDirection: 'row', gap: spacing.sm },
  step: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 2,
  },
  stepDone: { backgroundColor: colors.selected },
  note: { marginTop: spacing.xxl },
});
