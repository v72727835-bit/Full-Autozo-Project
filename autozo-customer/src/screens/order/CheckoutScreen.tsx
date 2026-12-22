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
  Monogram,
} from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { categoryById } from '../../data/catalog';
import { useAppStore, useDefaultAddress } from '../../store/useAppStore';
import { bookQuote } from '../../services/marketplace.service';
import { useLive } from '../../services/live';
import { freeSlots, SLOT_DAYS } from '../../utils/slots';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

export function CheckoutScreen({ route, navigation }: ScreenProps<'Checkout'>) {
  const t = useT();
  const { quote, categoryId } = route.params;
  const kind = categoryById(categoryId).kind;
  const address = useDefaultAddress();
  const location = useAppStore(s => s.location);
  const gstRate = useLive(s => s.state?.gst ?? 18);
  const days = SLOT_DAYS().filter(d => freeSlots(d.date).length);
  const [day, setDay] = useState(0);
  const fulfilment = useLive(
    s => s.state?.inquiries.find(i => i.id === quote.inquiryId)?.fulfilment,
  );
  // Going to the shop yourself needs no address, the city is enough.
  const goesThere = fulfilment === 'visit' || fulfilment === 'pickup';
  const [slot, setSlot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Services (garage, washing) need a time slot. Parts are delivered; towing is immediate; paperwork is scheduled by the partner.
  const needsSlot = kind === 'service';
  const gst = Math.round((quote.price * gstRate) / 100);
  const total = quote.price + gst + quote.deliveryFee;
  const addressText = address
    ? [address.line1, address.line2, address.city, address.pincode]
        .filter(Boolean)
        .join(', ')
    : goesThere && location
    ? `${location.city}, ${location.pincode}`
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
        slot: needsSlot ? `${days[day].label}, ${slot}` : undefined,
      });
      navigation.replace('OrderTracking', { orderId: order.id });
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
          title={t('Confirm for {amount}', { amount: formatINR(total) })}
          onPress={confirm}
          loading={loading}
        />
      }
    >
      <Card style={styles.biz}>
        <Monogram name={quote.business.name} size={48} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{quote.business.name}</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {quote.business.type}, {quote.business.distanceKm} km
          </AppText>
        </View>
      </Card>

      <AppText variant="h3" style={styles.section}>
        Address
      </AppText>
      <Card tone="alt">
        <ListRow
          icon="location"
          title={
            address
              ? address.label
              : goesThere
              ? 'Your area'
              : 'Add your address'
          }
          subtitle={
            addressText ||
            (location
              ? `${location.city}, ${location.pincode}`
              : 'No address yet')
          }
          onPress={() => navigation.navigate('Addresses', { pick: true })}
          right={
            <AppText variant="smallStrong" color={colors.link}>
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
            {days.map((d, i) => (
              <Chip
                key={d.label}
                label={d.label}
                selected={day === i}
                onPress={() => {
                  setDay(i);
                  setSlot(null);
                }}
              />
            ))}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.slotScroll}
            contentContainerStyle={styles.chips}
          >
            {freeSlots(days[day].date).map(s => (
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
        <PriceRow
          label={t('GST ({n}%)', { n: gstRate })}
          value={formatINR(gst)}
          muted
        />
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
        <InfoBanner text="The partner first confirms the booking. You pay after that. The partner gets the money only after the work is done." />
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
