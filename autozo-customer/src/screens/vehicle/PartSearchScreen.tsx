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
  PlateBadge,
  Screen,
  SkeletonBlock,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import {
  POPULAR_SEARCHES,
  SearchHit,
  SearchResult,
  searchCatalog,
} from '../../services/catalog.service';
import { categoryById } from '../../mocks/catalog';
import { useDefaultVehicle } from '../../store/useAppStore';
import { Category } from '../../types/models';
import { formatRange } from '../../utils/format';
import { useT } from '../../i18n';

/** Search by part name, part number, part brand or service name. */
export function PartSearchScreen({
  route,
  navigation,
}: ScreenProps<'PartSearch'>) {
  const t = useT();
  const vehicle = useDefaultVehicle();
  const [query, setQuery] = useState(route.params?.query ?? '');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);

  // Search as the user types, after a short pause.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResult(null);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      const r = await searchCatalog(q);
      setResult(r);
      setLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const openHit = (hit: SearchHit) => {
    if (!vehicle)
      return navigation.navigate('VehicleSearch', { mode: 'plate' });
    navigation.navigate('CreateInquiry', {
      categoryId: hit.item.categoryId,
      vehicle,
      items: [hit.item],
      note: hit.brand ? `${t('Brand')}: ${hit.brand}` : undefined,
    });
  };

  const openCategory = (c: Category) => {
    if (c.id === 'towing') return navigation.navigate('Roadside');
    if (c.id === 'rto' || c.id === 'insurance' || c.id === 'warranty')
      return navigation.navigate('DocumentService', { categoryId: c.id });
    navigation.navigate('Category', {
      categoryId: c.id,
      vehicle: vehicle ?? undefined,
    });
  };

  const empty = result && !result.hits.length && !result.categories.length;

  return (
    <Screen header={<Header title="Search" />}>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Part name, part number, brand or service"
        icon="search"
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
        right={
          query ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Icon name="close-circle" size={20} color={colors.textMuted} />
            </Pressable>
          ) : undefined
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
            Showing parts that fit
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
          <Icon name="car-sport" size={20} color={colors.violet} />
          <AppText
            variant="small"
            color={colors.textSecondary}
            style={styles.flex}
          >
            Add your vehicle to see only parts that fit it.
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
            Tip: type a part number like 16510M68K00, a brand like Bosch, or a
            service like AC service.
          </AppText>
        </>
      ) : null}

      {loading && !result ? (
        <View style={styles.section}>
          <SkeletonBlock height={70} />
          <SkeletonBlock height={70} />
        </View>
      ) : null}

      {empty ? (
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
            SERVICES
          </AppText>
          {result.categories.map(c => (
            <Card key={c.id} style={styles.row} onPress={() => openCategory(c)}>
              <View style={[styles.icon, { backgroundColor: c.tint }]}>
                <Icon name={c.icon} size={20} color={colors.textOnLight} />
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

      {result?.hits.length ? (
        <>
          <AppText
            variant="caption"
            color={colors.textMuted}
            style={styles.groupTitle}
          >
            {result.hits.length === 1
              ? t('1 RESULT')
              : t('{n} RESULTS', { n: result.hits.length })}
          </AppText>
          {result.hits.map(h => {
            const c = categoryById(h.item.categoryId);
            return (
              <Card
                key={h.item.id + (h.brand ?? '')}
                style={styles.row}
                onPress={() => openHit(h)}
                accessibilityLabel={`${h.item.name}, ${t('Get quotes')}`}
              >
                <View style={[styles.icon, { backgroundColor: c.tint }]}>
                  <Icon name={c.icon} size={20} color={colors.textOnLight} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{h.item.name}</AppText>
                  <AppText
                    variant="small"
                    color={colors.textSecondary}
                    translate={false}
                  >
                    {t(c.short)} ·{' '}
                    {formatRange(h.item.priceFrom, h.item.priceTo)}
                  </AppText>
                  <View style={styles.tags}>
                    {h.item.partNumber ? (
                      <View
                        style={[
                          styles.tag,
                          h.matchedBy === 'partNumber' && styles.tagOn,
                        ]}
                      >
                        <AppText
                          variant="caption"
                          color={
                            h.matchedBy === 'partNumber'
                              ? colors.textOnLight
                              : colors.textSecondary
                          }
                          translate={false}
                        >
                          {h.item.partNumber}
                        </AppText>
                      </View>
                    ) : null}
                    {h.brand ? (
                      <View style={[styles.tag, styles.tagOn]}>
                        <AppText
                          variant="caption"
                          color={colors.textOnLight}
                          translate={false}
                        >
                          {h.brand}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </View>
                <View style={styles.cta}>
                  <AppText variant="smallStrong" color={colors.violet}>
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
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  tag: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    height: 22,
    justifyContent: 'center',
  },
  tagOn: { backgroundColor: colors.light, borderColor: colors.light },
  cta: { alignSelf: 'center' },
});
