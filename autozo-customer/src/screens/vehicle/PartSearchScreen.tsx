import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Card,
  Chip,
  EmptyState,
  Header,
  Icon,
  Input,
  MicButton,
  PlateBadge,
  Screen,
  SkeletonBlock,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import {
  POPULAR_SEARCHES,
  SearchResult,
  searchCatalog,
} from '../../services/catalog.service';
import { categoryById } from '../../data/catalog';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { CatalogItem, Category } from '../../types/models';
import { openCategory as goToCategory } from '../../navigation/openCategory';
import { priceText } from '../../utils/format';
import { canListen } from '../../services/speech';
import { useVoice } from '../../utils/useVoice';
import { spokenSearch } from '../../utils/spokenSearch';
import { useT } from '../../i18n';

/** Search by part name, part number, part brand or service name. */
export function PartSearchScreen({
  route,
  navigation,
}: ScreenProps<'PartSearch'>) {
  const t = useT();
  const vehicle = useDefaultVehicle();
  const location = useAppStore(s => s.location);
  const [query, setQuery] = useState(route.params?.query ?? '');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const voice = useVoice(said =>
    setQuery(
      spokenSearch(said, vehicle ? `${vehicle.brand} ${vehicle.model}` : ''),
    ),
  );
  const speak = route.params?.speak;
  const [byVoice] = useState(speak);
  const { start } = voice;
  useEffect(() => {
    if (!speak) return;
    // Once only: a reload or "back" must not open the mic again.
    navigation.setParams({ speak: undefined });
    start();
  }, [speak, navigation, start]);

  // Search as the user types, after a short pause.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }
    let stale = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const r = await searchCatalog(q, location);
        if (!stale) {
          setResult(r);
          setError(null);
        }
      } catch (e: any) {
        if (!stale) setError(e?.message ?? 'Could not search');
      } finally {
        if (!stale) setLoading(false);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, location]);

  const openItem = (item: CatalogItem) => {
    if (!vehicle)
      return navigation.navigate('VehicleSearch', { mode: 'plate' });
    navigation.navigate('CreateInquiry', {
      categoryId: item.categoryId,
      vehicle,
      items: [item],
      note: item.brands?.[0] ? `${t('Brand')}: ${item.brands[0]}` : undefined,
    });
  };

  const openCategory = (c: Category) => goToCategory(navigation, c, vehicle);

  const empty = result && !result.items.length && !result.categories.length;

  return (
    <Screen header={<Header title="Search" />}>
      <Input
        value={voice.listening ? voice.words : query}
        onChangeText={text => {
          voice.cancel();
          setQuery(text);
        }}
        placeholder={
          voice.listening
            ? 'Listening…'
            : 'Part name, part number, brand or service'
        }
        icon="search"
        error={voice.error ? t(voice.error) : null}
        autoFocus={!byVoice}
        autoCorrect={false}
        returnKeyType="search"
        right={
          <View style={styles.tools}>
            {query && !voice.listening ? (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Icon name="close-circle" size={20} color={colors.textMuted} />
              </Pressable>
            ) : null}
            <MicButton
              listening={voice.listening}
              onPress={voice.listening ? voice.stop : voice.start}
            />
          </View>
        }
      />

      {vehicle ? (
        <Pressable
          onPress={() => navigation.navigate('Main', { screen: 'Garage' })}
          style={styles.forRow}
          accessibilityRole="button"
          accessibilityLabel="Change vehicle"
        >
          <AppText variant="small" color={colors.textSecondary}>
            Searching for
          </AppText>
          <AppText variant="smallStrong" translate={false}>
            {vehicle.brand} {vehicle.model}
          </AppText>
          {vehicle.plateNumber ? (
            <PlateBadge plate={vehicle.plateNumber} size="sm" />
          ) : null}
        </Pressable>
      ) : (
        <Card
          tone="alt"
          style={styles.noVehicle}
          onPress={() =>
            navigation.navigate('VehicleSearch', { mode: 'plate' })
          }
        >
          <Icon name="car-sport" size={20} color={colors.text} />
          <AppText
            variant="small"
            color={colors.textSecondary}
            style={styles.flex}
          >
            Add your vehicle, so shops can check what fits it.
          </AppText>
          <Icon name="chevron-forward" size={18} color={colors.textMuted} />
        </Card>
      )}

      {!result && !loading ? (
        <>
          <AppText variant="h3" style={styles.section}>
            Popular searches
          </AppText>
          <View style={styles.chips}>
            {POPULAR_SEARCHES.map(p => (
              <Chip
                key={p}
                label={p}
                icon="trending-up"
                onPress={() => setQuery(p)}
              />
            ))}
          </View>
          <AppText variant="small" color={colors.textMuted} style={styles.tip}>
            {canListen
              ? 'You can type or say a part, a brand, or a service like AC service.'
              : 'You can type a part number, a brand, or a service like AC service.'}
          </AppText>
        </>
      ) : null}

      {loading && !result ? (
        <View style={styles.section}>
          <SkeletonBlock height={70} />
          <SkeletonBlock height={70} />
        </View>
      ) : null}

      {error ? (
        <AppText variant="small" color={colors.danger} style={styles.section}>
          {error}
        </AppText>
      ) : null}

      {empty && !error ? (
        <EmptyState
          icon="search-outline"
          title="No match found"
          body="Try another word, or describe what you need and partners will reply with quotes."
        />
      ) : null}

      {result?.categories.length ? (
        <>
          <AppText
            variant="caption"
            color={colors.textMuted}
            style={styles.groupTitle}
          >
            Services
          </AppText>
          {result.categories.map(c => (
            <Card key={c.id} style={styles.row} onPress={() => openCategory(c)}>
              <View style={[styles.icon, { backgroundColor: c.tint }]}>
                <Icon name={c.icon} size={20} color={colors.text} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{c.name}</AppText>
                <AppText variant="small" color={colors.textSecondary}>
                  {c.description}
                </AppText>
              </View>
              <Icon name="chevron-forward" size={18} color={colors.textMuted} />
            </Card>
          ))}
        </>
      ) : null}

      {result?.items.length ? (
        <>
          <AppText
            variant="caption"
            color={colors.textMuted}
            style={styles.groupTitle}
          >
            {result.items.length === 1
              ? t('1 result')
              : t('{n} results', { n: result.items.length })}
          </AppText>
          {result.items.map(item => {
            const c = categoryById(item.categoryId);
            return (
              <Card
                key={item.id}
                style={styles.row}
                onPress={() => openItem(item)}
                accessibilityLabel={`${item.name}, ${t('Get quotes')}`}
              >
                <View style={[styles.icon, { backgroundColor: c.tint }]}>
                  <Icon name={c.icon} size={20} color={colors.text} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{item.name}</AppText>
                  <AppText
                    variant="small"
                    color={colors.textSecondary}
                    translate={false}
                  >
                    {[
                      priceText(item) || t(c.short),
                      item.brands?.[0],
                      item.partNumber,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </AppText>
                </View>
                <View style={styles.cta}>
                  <AppText variant="smallStrong" color={colors.link}>
                    Get quotes
                  </AppText>
                </View>
              </Card>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  forRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: -spacing.xs,
  },
  noVehicle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginRight: -spacing.md,
  },
  tip: { marginTop: spacing.lg },
  groupTitle: { marginTop: spacing.xl, marginBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: { alignSelf: 'center' },
});
