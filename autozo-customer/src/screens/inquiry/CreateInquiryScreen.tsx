import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Header,
  Icon,
  InfoBanner,
  Input,
  PlateBadge,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { categoryById } from '../../data/catalog';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { CatalogItem, Inquiry } from '../../types/models';
import { createInquiry } from '../../services/marketplace.service';
import { priceText } from '../../utils/format';
import { useT } from '../../i18n';

const FULFILMENT: Record<
  string,
  { key: Inquiry['fulfilment']; icon: string; title: string; body: string }[]
> = {
  product: [
    {
      key: 'delivery',
      icon: 'bicycle',
      title: 'Deliver to me',
      body: 'Rider brings it to your address',
    },
    {
      key: 'pickup',
      icon: 'storefront',
      title: 'I will pick up',
      body: 'Collect from the shop',
    },
  ],
  service: [
    {
      key: 'visit',
      icon: 'business',
      title: 'I will visit',
      body: 'Take the vehicle to the garage',
    },
    {
      key: 'at_location',
      icon: 'home',
      title: 'Come to me',
      body: 'Mechanic or pickup at your place',
    },
  ],
};

export function CreateInquiryScreen({
  route,
  navigation,
}: ScreenProps<'CreateInquiry'>) {
  const t = useT();
  const category = categoryById(route.params.categoryId);
  const fallback = useDefaultVehicle();
  const vehicle = route.params.vehicle ?? fallback;
  const location = useAppStore(s => s.location);
  const [items, setItems] = useState<CatalogItem[]>(route.params.items ?? []);
  const [note, setNote] = useState(route.params.note ?? '');
  const options = FULFILMENT[category.kind] ?? FULFILMENT.service;
  const [fulfilment, setFulfilment] = useState<Inquiry['fulfilment']>(
    options[0].key,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSend = !!vehicle && (items.length > 0 || note.trim().length >= 3);

  const send = async () => {
    if (!vehicle) return;
    if (!canSend) return setError('Select an item or tell us what you need');
    setLoading(true);
    setError(null);
    try {
      const inq = await createInquiry({
        categoryId: category.id,
        vehicle,
        items,
        note: note.trim() || undefined,
        fulfilment,
        location,
      });
      navigation.replace('Quotes', { inquiryId: inq.id });
    } catch (e: any) {
      setError(e?.message ?? 'Could not send request');
    } finally {
      setLoading(false);
    }
  };

  if (!vehicle) {
    return (
      <Screen header={<Header title="New request" />}>
        <Card tone="alt" style={styles.gap}>
          <AppText variant="h3">Add your vehicle first</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            Partners need to know the vehicle to quote the right part or
            service.
          </AppText>
          <Button
            title="Add vehicle"
            icon="add"
            size="md"
            onPress={() =>
              navigation.replace('VehicleSearch', { mode: 'plate' })
            }
            style={styles.mtMd}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      header={<Header title="New request" subtitle={category.name} />}
      footer={
        <Button
          title="Send to partners near me"
          icon="paper-plane"
          onPress={send}
          loading={loading}
          disabled={!canSend}
        />
      }
    >
      <Card tone="alt" style={styles.vehicle}>
        <Icon name="car-sport" size={22} color={colors.text} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">
            {vehicle.brand} {vehicle.model}
          </AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {vehicle.variant}, {vehicle.year}, {vehicle.fuel}
          </AppText>
        </View>
        <PlateBadge plate={vehicle.plateNumber} size="sm" />
      </Card>

      <AppText variant="h3" style={styles.section}>
        {items.length
          ? t('Selected ({n})', { n: items.length })
          : 'What do you need?'}
      </AppText>
      {items.map(it => (
        <View key={it.id} style={styles.item}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{it.name}</AppText>
            {it.priceFrom ? (
              <AppText variant="small" color={colors.textSecondary}>
                {t('In shops near you: {price}', { price: priceText(it) })}
              </AppText>
            ) : null}
          </View>
          <Pressable
            onPress={() => setItems(list => list.filter(x => x.id !== it.id))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${it.name}`}
          >
            <Icon name="close-circle" size={22} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}

      <Input
        label={
          items.length
            ? 'Anything else? (optional)'
            : 'Describe the problem or part'
        }
        value={note}
        onChangeText={v => {
          setNote(v);
          setError(null);
        }}
        placeholder={
          category.kind === 'service'
            ? 'e.g. AC not cooling, noise from front wheel'
            : 'e.g. front brake pads, genuine only'
        }
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        style={styles.textarea}
        error={error}
      />

      <AppText variant="h3" style={styles.sectionTight}>
        How do you want it?
      </AppText>
      <View style={styles.options}>
        {options.map(o => {
          const on = fulfilment === o.key;
          return (
            <Pressable
              key={o.key}
              onPress={() => setFulfilment(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.option, on && styles.optionOn]}
            >
              <Icon
                name={o.icon}
                size={22}
                color={on ? colors.onSelected : colors.text}
              />
              <AppText
                variant="bodyStrong"
                color={on ? colors.onSelected : colors.text}
              >
                {o.title}
              </AppText>
              <AppText
                variant="small"
                color={on ? colors.onSelectedMuted : colors.textSecondary}
              >
                {o.body}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.loc}>
        <Icon name="location" size={18} color={colors.text} />
        <AppText
          variant="small"
          color={colors.textSecondary}
          style={styles.flex}
        >
          {t('Shops that serve {place} will get this request.', {
            place: location
              ? `${location.area || location.city} (${location.pincode})`
              : t('your location'),
          })}
        </AppText>
      </View>
      <InfoBanner text="You get quotes from several partners. Compare price, distance and rating, then book the one you like." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 4, marginTop: spacing.lg },
  mtMd: { marginTop: spacing.md },
  vehicle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  flex: { flex: 1 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  sectionTight: { marginTop: spacing.sm, marginBottom: spacing.md },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  textarea: { minHeight: 96 },
  options: { flexDirection: 'row', gap: spacing.md },
  option: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 4,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  loc: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    marginVertical: spacing.xl,
  },
});
