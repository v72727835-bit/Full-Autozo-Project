import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Chip,
  Divider,
  Header,
  Icon,
  InfoBanner,
  ListRow,
  PriceRow,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { categoryById } from '../../mocks/catalog';
import { useAppStore, useDefaultAddress } from '../../store/useAppStore';
import { bookQuote } from '../../services/marketplace.service';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

const DAYS = ['Today', 'Tomorrow', 'Day after'];
const SLOTS = ['9–11 AM', '11 AM–1 PM', '2–4 PM', '4–6 PM', '6–8 PM'];

export function CheckoutScreen({ route, navigation }: ScreenProps<'Checkout'>) {
  const t = useT();
  const { quote, categoryId } = route.params;
  const kind = categoryById(categoryId).kind;
  const address = useDefaultAddress();
  const location = useAppStore(s => s.location);
  const [day, setDay] = useState(DAYS[0]);
  const [slot, setSlot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Services (garage, washing) need a time slot. Parts are delivered; towing is immediate; paperwork is scheduled by the partner.
  const needsSlot = kind === 'service';
  const gst = Math.round(quote.price * 0.18);
  const total = quote.price + gst + quote.deliveryFee;
  const addressText = address
    ? `${address.line1}, ${address.city} ${address.pincode}`
    : location
    ? `${location.area}, ${location.city} ${location.pincode}`
    : '';

  const confirm = async () => {
    if (!addressText) return setError('Add an address first');
    if (needsSlot && !slot) return setError('Pick a time slot');
    setLoading(true);
    setError(null);
    try {
      const order = await bookQuote({
        quote,
        address: addressText,
        slot: needsSlot ? `${day}, ${slot}` : undefined,
      });
      navigation.replace('Payment', { orderId: order.id });
    } catch (e: any) {
      setError(e?.message ?? 'Could not book');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      header={<Header title="Confirm booking" />}
      footer={
        <Button
          title={t('Confirm · {amount}', { amount: formatINR(total) })}
          onPress={confirm}
          loading={loading}
        />
      }
    >
      <Card style={styles.biz}>
        <View style={styles.logo}>
          <AppText variant="h3" color={colors.textOnLight}>
            {quote.business.name.slice(0, 1)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{quote.business.name}</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            ★ {quote.business.rating} · {quote.business.distanceKm} km ·{' '}
            {quote.business.type}
          </AppText>
        </View>
      </Card>

      <AppText variant="h3" style={styles.section}>
        Address
      </AppText>
      <Card tone="alt">
        <ListRow
          icon="location"
          title={address ? address.label : 'Current location'}
          subtitle={addressText || 'No address yet'}
          onPress={() => navigation.navigate('Addresses', { pick: true })}
          right={
            <AppText variant="smallStrong" color={colors.violet}>
              Change
            </AppText>
          }
        />
      </Card>

      {needsSlot ? (
        <>
          <AppText variant="h3" style={styles.section}>
            When?
          </AppText>
          <View style={styles.chips}>
            {DAYS.map(d => (
              <Chip
                key={d}
                label={d}
                selected={day === d}
                onPress={() => setDay(d)}
              />
            ))}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.slotScroll}
            contentContainerStyle={styles.chips}
          >
            {SLOTS.map(s => (
              <Chip
                key={s}
                label={s}
                icon="time-outline"
                selected={slot === s}
                onPress={() => {
                  setSlot(s);
                  setError(null);
                }}
              />
            ))}
          </ScrollView>
        </>
      ) : null}

      <AppText variant="h3" style={styles.section}>
        Price details
      </AppText>
      <Card>
        <PriceRow label="Quoted price" value={formatINR(quote.price)} />
        <PriceRow
          label="Delivery / visit fee"
          value={quote.deliveryFee ? formatINR(quote.deliveryFee) : 'Free'}
        />
        <PriceRow label="GST (18%)" value={formatINR(gst)} muted />
        <Divider />
        <PriceRow label="Total" value={formatINR(total)} strong />
      </Card>

      {quote.warrantyMonths ? (
        <View style={styles.warranty}>
          <Icon name="shield-checkmark" size={18} color={colors.success} />
          <AppText variant="small" color={colors.textSecondary}>
            {t('{n}-month warranty from {name}', {
              n: quote.warrantyMonths,
              name: quote.business.name,
            })}
          </AppText>
        </View>
      ) : null}
      {error ? (
        <AppText variant="small" color={colors.danger} style={styles.err}>
          {error}
        </AppText>
      ) : null}
      <View style={styles.mt}>
        <InfoBanner text="Pay securely in the next step. Money goes to the partner only after the work is done." />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  biz: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'nowrap', gap: spacing.sm },
  slotScroll: {
    marginTop: spacing.md,
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  warranty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  err: { marginTop: spacing.md },
  mt: { marginTop: spacing.lg },
});
