import React, { useMemo, useState } from 'react';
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
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { FuelType, SearchMode } from '../../types/models';
import {
  buildVehicle,
  getBrands,
  lookupByPlate,
  lookupByVin,
} from '../../services/vehicle.service';
import { MasterModel } from '../../mocks/vehicles';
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
  return (
    <Screen header={<Header title="Find your vehicle" />}>
      <SegmentedTabs tabs={TABS} value={mode} onChange={setMode} />
      <View style={styles.body}>
        {mode === 'plate' ? (
          <PlateSearch
            onFound={v => navigation.navigate('VehicleDetail', { vehicle: v })}
          />
        ) : null}
        {mode === 'vin' ? (
          <VinSearch
            onFound={v => navigation.navigate('VehicleDetail', { vehicle: v })}
          />
        ) : null}
        {mode === 'bmy' ? (
          <BrandModelYear
            onDone={v => navigation.navigate('VehicleDetail', { vehicle: v })}
          />
        ) : null}
      </View>
    </Screen>
  );
}

type Found = (v: Awaited<ReturnType<typeof lookupByPlate>>) => void;

function PlateSearch({ onFound }: { onFound: Found }) {
  const [plate, setPlate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const search = async (value = plate) => {
    if (!isValidPlate(value))
      return setError('Enter a valid number plate, like MH12AB1234');
    setLoading(true);
    setError(null);
    try {
      onFound(await lookupByPlate(value));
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
        <View style={styles.ind}>
          <AppText variant="caption" color="#FFFFFF">
            IND
          </AppText>
        </View>
        <TextInput
          value={formatPlate(plate)}
          onChangeText={t => {
            setPlate(cleanPlate(t).slice(0, 11));
            setError(null);
          }}
          placeholder="MH 12 AB 1234"
          placeholderTextColor="#6B6B7B"
          selectionColor={colors.primary}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          maxLength={14}
          returnKeyType="search"
          onSubmitEditing={() => search()}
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
        onPress={() => search()}
        loading={loading}
        disabled={plate.length < 6}
        style={styles.cta}
      />
      <AppText
        variant="smallStrong"
        color={colors.textSecondary}
        style={styles.tryLabel}
      >
        Try a sample
      </AppText>
      <View style={styles.chips}>
        {['MH12AB1234', 'UP64CD5678'].map(p => (
          <Chip
            key={p}
            label={formatPlate(p)}
            onPress={() => {
              setPlate(p);
              search(p);
            }}
          />
        ))}
      </View>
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
          <Icon name="help-circle" size={20} color={colors.violet} />
          <AppText variant="bodyStrong">Where do I find it?</AppText>
        </View>
        <AppText variant="small" color={colors.textSecondary}>
          • On your RC (registration certificate), as “Chassis No.”{'\n'}•
          Bottom of the windscreen, driver side{'\n'}• Sticker on the driver
          door frame
        </AppText>
      </Card>
    </>
  );
}

function BrandModelYear({ onDone }: { onDone: Found }) {
  const { data: brands, loading, error, reload } = useAsync(getBrands, []);
  const [brand, setBrand] = useState<string | null>(null);
  const [model, setModel] = useState<MasterModel | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [fuel, setFuel] = useState<FuelType | null>(null);
  const [variant, setVariant] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const models = useMemo(
    () => brands?.find(b => b.brand === brand)?.models ?? [],
    [brands, brand],
  );
  const filteredBrands = useMemo(
    () =>
      (brands ?? []).filter(b =>
        b.brand.toLowerCase().includes(query.toLowerCase()),
      ),
    [brands, query],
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

  const ready = brand && model && year && fuel && variant;

  return (
    <>
      <Steps brand={brand} model={model?.model} year={year} onEdit={reset} />

      {!brand ? (
        <>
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
                <View style={styles.brandLogo}>
                  <AppText variant="h3" color={colors.textOnLight}>
                    {b.brand.slice(0, 1)}
                  </AppText>
                </View>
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
                color={colors.violet}
              />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{m.model}</AppText>
                <AppText variant="small" color={colors.textSecondary}>
                  {m.years[m.years.length - 1]}–{m.years[0]} ·{' '}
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
          <AppText variant="h2" style={styles.stepTitle}>
            Variant
          </AppText>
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
          <Button
            title="Show parts & services"
            iconRight="arrow-forward"
            disabled={!ready}
            onPress={() =>
              ready && onDone(buildVehicle(brand, model, year, fuel, variant))
            }
            style={styles.cta}
          />
        </>
      )}
      <View style={styles.note}>
        <InfoBanner text="Vehicle list comes from the vehicle master database. More brands appear automatically once the data provider is connected." />
      </View>
    </>
  );
}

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
      {items.map((s, i) => (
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
            color={s.value ? colors.textOnLight : colors.textMuted}
          >
            {i + 1}. {s.label.toUpperCase()}
          </AppText>
          <AppText
            variant="smallStrong"
            color={s.value ? colors.textOnLight : colors.textMuted}
            numberOfLines={1}
          >
            {s.value ?? '—'}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: spacing.xxl },
  sub: { marginTop: spacing.xs, marginBottom: spacing.xl },
  plateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.light,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.textOnLight,
  },
  ind: {
    width: 44,
    alignSelf: 'stretch',
    backgroundColor: '#1E3A8A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateInput: {
    flex: 1,
    height: 64,
    paddingHorizontal: spacing.lg,
    color: colors.textOnLight,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 2,
  },
  err: { marginTop: spacing.sm },
  cta: { marginTop: spacing.xl },
  tryLabel: { marginTop: spacing.xxl, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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
  brandLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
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
  stepDone: { backgroundColor: colors.light },
  note: { marginTop: spacing.xxl },
});
