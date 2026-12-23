import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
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
  Monogram,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import {
  cancelInquiry,
  getQuotes,
  markInquiryAbandoned,
} from '../../services/marketplace.service';
import { categoryById } from '../../data/catalog';
import { PartSource, Quote, StockStatus } from '../../types/models';
import { useT } from '../../i18n';
import { useAsync } from '../../utils/useAsync';
import { formatDuration, formatINR } from '../../utils/format';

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
  const { data, loading, error, reload, silentReload } = useAsync(
    () => getQuotes(inquiryId),
    [inquiryId],
  );
  const [sort, setSort] = useState<Sort>('price');
  const check = useRef(silentReload);
  check.current = silentReload;

  // Quotes come in one by one, so keep looking while the screen is open.
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => check.current(), 5000);
      return () => clearInterval(timer);
    }, []),
  );

  // If the customer leaves without booking, the partners still get an alert.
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
        <LoadingState label="Loading your request…" />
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
  const open = ['Sent', 'Quoted'].includes(data.inquiry.status);

  const askCancel = () =>
    Alert.alert(t('Cancel this request?'), undefined, [
      { text: t('Keep'), style: 'cancel' },
      {
        text: t('Cancel request'),
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelInquiry(inquiryId);
            navigation.navigate('Main', { screen: 'Home' });
          } catch (e: any) {
            Alert.alert(t('Could not cancel'), t(e?.message ?? ''));
          }
        },
      },
    ]);

  return (
    <Screen
      header={
        <Header
          title="Compare quotes"
          subtitle={`${t(category.name)}, ${data.inquiry.vehicle.model}`}
          onBack={() => navigation.navigate('Main', { screen: 'Home' })}
        />
      }
    >
      {data.quotes.length ? (
        <>
          <View style={styles.summary}>
            <AppText variant="small" color={colors.textSecondary}>
              {data.quotes.length === 1
                ? t('1 quote received')
                : t('{n} quotes received', { n: data.quotes.length })}
            </AppText>
            <View style={styles.sumRow}>
              <AppText variant="hero">{formatINR(min)}</AppText>
              {max > min ? (
                <AppText
                  variant="bodyStrong"
                  color={colors.textSecondary}
                  style={styles.sumTo}
                >
                  {t('to {amount}', { amount: formatINR(max) })}
                </AppText>
              ) : null}
            </View>
            {max > min ? (
              <View style={styles.save}>
                <Icon name="trending-down" size={16} color={colors.success} />
                <AppText variant="smallStrong" color={colors.success}>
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
              cheapest={q.id === cheapestId && available.length > 1}
              open={open}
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
          icon={open ? 'hourglass-outline' : 'time-outline'}
          title={
            open
              ? data.inquiry.askedCount
                ? 'Waiting for quotes'
                : 'No shop near you yet'
              : 'This request is closed'
          }
          body={
            open
              ? data.inquiry.askedCount
                ? t(
                    'Shops with your request: {n}. Prices show here as they reply, and you get an alert.',
                    { n: data.inquiry.askedCount },
                  )
                : 'We have no partner for this work in your area. Our team can see your request and is looking for one.'
              : 'No price came in time. You can send the request again.'
          }
        />
      )}
      {open ? (
        <Button
          title="Cancel request"
          variant="ghost"
          onPress={askCancel}
          style={styles.cancel}
        />
      ) : null}
    </Screen>
  );
}

function QuoteCard({
  quote,
  cheapest,
  open,
  onBook,
}: {
  quote: Quote;
  cheapest: boolean;
  open: boolean;
  onBook: () => void;
}) {
  const t = useT();
  const outOfStock = quote.stock === 'out_of_stock';
  const b = quote.business;
  return (
    <Card style={[styles.card, cheapest && styles.cardBest]}>
      {cheapest ? (
        <View style={styles.best}>
          <AppText variant="caption" color={colors.onPrimary}>
            Best price
          </AppText>
        </View>
      ) : null}
      <View style={styles.row}>
        <Monogram name={b.name} />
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
            {b.specialist ?? b.type}, {b.distanceKm} km
          </AppText>
          <View style={styles.rating}>
            {b.reviews ? (
              <>
                <RatingStars value={b.rating} size={13} />
                <AppText variant="small" color={colors.textSecondary}>
                  {b.rating} ({b.reviews})
                </AppText>
              </>
            ) : (
              <AppText variant="small" color={colors.textSecondary}>
                No ratings yet
              </AppText>
            )}
          </View>
        </View>
        <AppText variant="h2" style={cheapest && styles.underBest}>
          {formatINR(total(quote))}
        </AppText>
      </View>
      <AppText
        variant="small"
        color={colors.textSecondary}
        align="right"
        style={styles.extra}
      >
        {quote.deliveryFee
          ? t('with {fee} delivery, GST extra', {
              fee: formatINR(quote.deliveryFee),
            })
          : 'GST extra'}
      </AppText>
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
        <AppText variant="small" color={colors.link} style={styles.note}>
          “{quote.note}”
        </AppText>
      ) : null}
      <Button
        title={
          outOfStock ? 'Out of stock' : open ? 'Book this' : 'Request closed'
        }
        size="md"
        variant={cheapest ? 'primary' : 'light'}
        disabled={outOfStock || !open}
        onPress={onBook}
        style={styles.book}
      />
    </Card>
  );
}

const SOURCE_TONE: Record<PartSource, { fg: string; bg: string }> = {
  OEM: { fg: colors.success, bg: colors.successSoft },
  OES: { fg: colors.info, bg: colors.infoSoft },
  Aftermarket: { fg: colors.text, bg: colors.surfaceRaised },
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
  cancel: { marginTop: spacing.lg },
  summary: {
    marginTop: spacing.md,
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
    marginTop: spacing.xs,
  },
  sortScroll: { marginHorizontal: -20, marginVertical: spacing.lg },
  sorts: { gap: spacing.sm, paddingHorizontal: 20 },
  card: {
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  cardBest: { borderColor: colors.success },
  best: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: colors.success,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderBottomLeftRadius: radius.md,
  },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  underBest: { marginTop: spacing.lg },
  extra: { marginTop: spacing.xs },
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
    borderRadius: radius.sm,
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
