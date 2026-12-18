import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  Icon,
  LoadingState,
  RatingStars,
  Screen,
} from '../../components';
import { colors, heroGradient, palette, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import {
  getQuotes,
  markInquiryAbandoned,
} from '../../services/marketplace.service';
import { categoryById } from '../../mocks/catalog';
import { PartSource, Quote, StockStatus } from '../../types/models';
import { useT } from '../../i18n';
import { useAsync } from '../../utils/useAsync';
import { formatDuration, formatINR } from '../../utils/format';
import { Gradient } from '../../components/Gradient';

type Sort = 'price' | 'distance' | 'rating' | 'eta';
const SORTS: { key: Sort; label: string }[] = [
  { key: 'price', label: 'Lowest price' },
  { key: 'distance', label: 'Nearest' },
  { key: 'rating', label: 'Top rated' },
  { key: 'eta', label: 'Fastest' },
];

const total = (q: Quote) => q.price + q.deliveryFee;

/** Quote comparison: cheapest vs costliest, distance, rating, warranty. */
export function QuotesScreen({ route, navigation }: ScreenProps<'Quotes'>) {
  const t = useT();
  const { inquiryId } = route.params;
  const { data, loading, error, reload } = useAsync(
    () => getQuotes(inquiryId),
    [inquiryId],
  );
  const [sort, setSort] = useState<Sort>('price');

  // Client asked: if the customer leaves without booking, vendors still get an alert.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', () =>
        markInquiryAbandoned(inquiryId),
      ),
    [navigation, inquiryId],
  );

  const sorted = useMemo(() => {
    const list = [...(data?.quotes ?? [])];
    const by: Record<Sort, (a: Quote, b: Quote) => number> = {
      price: (a, b) => total(a) - total(b),
      distance: (a, b) => a.business.distanceKm - b.business.distanceKm,
      rating: (a, b) => b.business.rating - a.business.rating,
      eta: (a, b) => a.etaMins - b.etaMins,
    };
    return list.sort(by[sort]);
  }, [data, sort]);

  if (loading)
    return (
      <Screen header={<Header title="Quotes" />} scroll={false}>
        <LoadingState label="Asking partners near you…" />
      </Screen>
    );
  if (error || !data)
    return (
      <Screen header={<Header title="Quotes" />} scroll={false}>
        <ErrorState message={error ?? 'Not found'} onRetry={reload} />
      </Screen>
    );

  const available = data.quotes.filter(q => q.stock !== 'out_of_stock');
  const prices = (available.length ? available : data.quotes).map(total);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const cheapestId = available.find(q => total(q) === min)?.id;
  const category = categoryById(data.inquiry.categoryId);

  return (
    <Screen
      header={
        <Header
          title="Compare quotes"
          subtitle={`${t(category.name)} · ${data.inquiry.vehicle.model}`}
          onBack={() => navigation.navigate('Main', { screen: 'Home' })}
        />
      }
    >
      {data.quotes.length ? (
        <>
          <View style={styles.summary}>
            <Gradient colors={heroGradient} angle="horizontal" />
            <AppText variant="caption" color={colors.textOnLightSecondary}>
              {t('{n} QUOTES RECEIVED', { n: data.quotes.length })}
            </AppText>
            <View style={styles.sumRow}>
              <AppText variant="hero" color={colors.textOnLight}>
                {formatINR(min)}
              </AppText>
              <AppText
                variant="bodyStrong"
                color={colors.textOnLightSecondary}
                style={styles.sumTo}
              >
                {t('to {amount}', { amount: formatINR(max) })}
              </AppText>
            </View>
            {max > min ? (
              <View style={styles.save}>
                <Icon name="trending-down" size={16} color={colors.text} />
                <AppText variant="smallStrong" color={colors.text}>
                  {t('Save up to {amount} by comparing', {
                    amount: formatINR(max - min),
                  })}
                </AppText>
              </View>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.sortScroll}
            contentContainerStyle={styles.sorts}
          >
            {SORTS.map(s => (
              <Chip
                key={s.key}
                label={s.label}
                selected={sort === s.key}
                onPress={() => setSort(s.key)}
              />
            ))}
          </ScrollView>

          {sorted.map(q => (
            <QuoteCard
              key={q.id}
              quote={q}
              cheapest={q.id === cheapestId}
              onBook={() =>
                navigation.navigate('Checkout', {
                  quote: q,
                  categoryId: data.inquiry.categoryId,
                })
              }
            />
          ))}
        </>
      ) : (
        <EmptyState
          icon="hourglass-outline"
          title="Waiting for quotes"
          body="Partners near you are checking. We will notify you as soon as a quote arrives."
          action="Refresh"
          onAction={reload}
        />
      )}
    </Screen>
  );
}

function QuoteCard({
  quote,
  cheapest,
  onBook,
}: {
  quote: Quote;
  cheapest: boolean;
  onBook: () => void;
}) {
  const t = useT();
  const outOfStock = quote.stock === 'out_of_stock';
  const b = quote.business;
  return (
    <Card style={[styles.card, cheapest && styles.cardBest]}>
      {cheapest ? (
        <View style={styles.best}>
          <AppText variant="caption" color={colors.onAccent}>
            BEST PRICE
          </AppText>
        </View>
      ) : null}
      <View style={styles.row}>
        <View style={styles.logo}>
          <AppText variant="h3" color={colors.textOnLight}>
            {b.name.slice(0, 1)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <AppText
              variant="bodyStrong"
              numberOfLines={2}
              style={styles.shrink}
            >
              {b.name}
            </AppText>
            {b.verified ? (
              <Icon name="checkmark-circle" size={16} color={colors.info} />
            ) : null}
          </View>
          <AppText
            variant="small"
            color={colors.textSecondary}
            numberOfLines={1}
          >
            {b.specialist ?? b.type} · {b.distanceKm} km
          </AppText>
          <View style={styles.rating}>
            <RatingStars value={b.rating} size={13} />
            <AppText variant="small" color={colors.textSecondary}>
              {b.rating} ({b.reviews})
            </AppText>
          </View>
        </View>
        <View style={styles.priceCol}>
          <AppText variant="h2">{formatINR(total(quote))}</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {quote.deliveryFee
              ? t('incl. {fee} delivery', { fee: formatINR(quote.deliveryFee) })
              : 'no extra fee'}
          </AppText>
        </View>
      </View>
      {quote.partSource ? (
        <View style={styles.partRow}>
          <View
            style={[
              styles.typePill,
              { backgroundColor: SOURCE_TONE[quote.partSource].bg },
            ]}
          >
            <AppText variant="caption" color={SOURCE_TONE[quote.partSource].fg}>
              {quote.partSource}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText variant="smallStrong" numberOfLines={1}>
              {quote.partBrand ?? ''}
            </AppText>
            {quote.partNumber ? (
              <AppText
                variant="small"
                color={colors.textSecondary}
                numberOfLines={1}
                translate={false}
              >
                {t('Part no.')} {quote.partNumber}
              </AppText>
            ) : null}
          </View>
          {quote.stock ? (
            <StockBadge stock={quote.stock} qty={quote.stockQty} />
          ) : null}
        </View>
      ) : null}
      <View style={styles.facts}>
        <Fact icon="time-outline" text={formatDuration(quote.etaMins)} />
        {quote.warrantyMonths ? (
          <Fact
            icon="shield-checkmark-outline"
            text={t('{n} mo warranty', { n: quote.warrantyMonths })}
          />
        ) : null}
      </View>
      {quote.note ? (
        <AppText variant="small" color={colors.violet} style={styles.note}>
          “{quote.note}”
        </AppText>
      ) : null}
      <Button
        title={outOfStock ? 'Out of stock' : 'Book this'}
        size="md"
        variant={cheapest ? 'primary' : 'light'}
        disabled={outOfStock}
        onPress={onBook}
        style={styles.book}
      />
    </Card>
  );
}

const SOURCE_TONE: Record<PartSource, { fg: string; bg: string }> = {
  OEM: { fg: colors.onAccent, bg: colors.accent },
  OES: { fg: colors.textOnLight, bg: palette.sky100 },
  Aftermarket: { fg: colors.textOnLight, bg: palette.grey300 },
};

function StockBadge({ stock, qty }: { stock: StockStatus; qty?: number }) {
  const t = useT();
  const tone =
    stock === 'in_stock'
      ? { fg: colors.success, bg: colors.successSoft, label: t('In stock') }
      : stock === 'limited'
      ? {
          fg: colors.warning,
          bg: colors.warningSoft,
          label: t('Only {n} left', { n: qty ?? 1 }),
        }
      : { fg: colors.danger, bg: colors.dangerSoft, label: t('Out of stock') };
  return (
    <View style={[styles.stock, { backgroundColor: tone.bg }]}>
      <AppText variant="caption" color={tone.fg} translate={false}>
        {tone.label}
      </AppText>
    </View>
  );
}

function Fact({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={14} color={colors.textSecondary} />
      <AppText variant="small" color={colors.textSecondary}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  sumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  sumTo: { marginBottom: 8 },
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.md,
    height: 30,
    borderRadius: radius.pill,
    marginTop: spacing.md,
  },
  sortScroll: { marginHorizontal: -20, marginVertical: spacing.lg },
  sorts: { gap: spacing.sm, paddingHorizontal: 20 },
  card: {
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardBest: { borderColor: colors.accent },
  best: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderBottomLeftRadius: radius.md,
  },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  logo: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  priceCol: { alignItems: 'flex-end', marginTop: spacing.lg },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  typePill: {
    paddingHorizontal: spacing.sm,
    height: 22,
    borderRadius: radius.sm,
    justifyContent: 'center',
  },
  stock: {
    paddingHorizontal: spacing.sm,
    height: 22,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  note: { marginTop: spacing.sm },
  book: { marginTop: spacing.md },
});
