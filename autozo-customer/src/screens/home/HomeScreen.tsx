import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  CategoryTile,
  Icon,
  IconButton,
  MicButton,
  Screen,
  SectionHeader,
  StatusBadge,
  VehicleHero,
  TabHeader,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { RootStackParamList, TabParamList } from '../../navigation/types';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { categoryById } from '../../data/catalog';
import { Category, SearchMode } from '../../types/models';
import { refresh, useCategories, useLive } from '../../services/live';
import { openCategory as goToCategory } from '../../navigation/openCategory';
import { formatINR } from '../../utils/format';
import { useWide } from '../../utils/useWide';
import { useT } from '../../i18n';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

const SEARCH_MODES: {
  mode: SearchMode;
  icon: string;
  title: string;
  hint: string;
}[] = [
  { mode: 'plate', icon: 'card', title: 'Number plate', hint: 'MH 12 AB 1234' },
  {
    mode: 'vin',
    icon: 'barcode',
    title: 'VIN / Chassis',
    hint: '17 characters',
  },
  {
    mode: 'bmy',
    icon: 'list',
    title: 'Brand, model and year',
    hint: 'Pick from list',
  },
];

export function HomeScreen({ navigation }: Props) {
  const t = useT();
  const wide = useWide();
  const user = useAppStore(s => s.user);
  const location = useAppStore(s => s.location);
  const vehicle = useDefaultVehicle();
  const live = useLive(s => s.state);
  const categories = useCategories();
  const [refreshing, setRefreshing] = useState(false);

  const active = (live?.orders ?? [])
    .filter(o => !['Completed', 'Closed', 'Cancelled'].includes(o.status))
    .slice(0, 2);
  const unread = (live?.notifications ?? []).filter(n => !n.read).length;

  const load = () => refresh().catch(() => {});
  const openCategory = (c: Category) => goToCategory(navigation, c, vehicle);

  const firstName = user?.name?.split(' ')[0];

  const place = (
    <Pressable
      onPress={() => navigation.navigate('LocationSetup', { mode: 'change' })}
      style={styles.loc}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Change location"
    >
      <Icon name="location" size={15} color={colors.text} />
      <AppText
        variant="smallStrong"
        color={colors.textSecondary}
        numberOfLines={1}
        style={styles.locText}
      >
        {location
          ? `${location.area || location.city}, ${location.pincode}`
          : 'Set your location'}
      </AppText>
      <Icon name="chevron-down" size={14} color={colors.textSecondary} />
    </Pressable>
  );

  return (
    <Screen
      wide={wide}
      header={
        <TabHeader
          title={`${t('Hello')} ${firstName || t('there')}`}
          below={place}
          right={
            <IconButton
              icon="notifications-outline"
              label="Notifications"
              badge={unread}
              onPress={() => navigation.navigate('Alerts')}
            />
          }
        />
      }
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <View style={styles.searchBar}>
        <Pressable
          onPress={() => navigation.navigate('PartSearch')}
          accessibilityRole="search"
          accessibilityLabel="Search part, part number, brand or service"
          style={({ pressed }) => [
            styles.searchText,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Icon name="search" size={20} color={colors.textMuted} />
          <AppText
            variant="body"
            color={colors.textMuted}
            numberOfLines={1}
            style={styles.flex}
          >
            Search part, part no., brand or service
          </AppText>
        </Pressable>
        <MicButton
          onPress={() => navigation.navigate('PartSearch', { speak: true })}
        />
      </View>

      <View style={wide && styles.columns}>
        <View style={wide && styles.flex}>
          <VehicleHero
            vehicle={vehicle}
            onPress={() =>
              vehicle
                ? navigation.navigate('VehicleDetail', { vehicle })
                : navigation.navigate('VehicleSearch', { mode: 'plate' })
            }
            onAction={vehicle ? () => navigation.navigate('Garage') : undefined}
          />

          <SectionHeader title="Find what fits your vehicle" />
          <Card style={styles.searchCol}>
            {SEARCH_MODES.map((m, i) => (
              <Pressable
                key={m.mode}
                accessibilityRole="button"
                onPress={() =>
                  navigation.navigate('VehicleSearch', { mode: m.mode })
                }
                style={({ pressed }) => [
                  styles.searchRow,
                  i > 0 && styles.searchLine,
                  pressed && styles.rowPressed,
                ]}
                accessibilityLabel={`Search by ${m.title}`}
              >
                <Icon name={m.icon} size={24} color={colors.text} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">
                    {t('Search by {x}', { x: t(m.title) })}
                  </AppText>
                  <AppText variant="small" color={colors.textSecondary}>
                    {m.hint}
                  </AppText>
                </View>
                <Icon
                  name="chevron-forward"
                  size={18}
                  color={colors.textMuted}
                />
              </Pressable>
            ))}
          </Card>
        </View>
        <View style={wide && styles.flex}>
          <Pressable
            onPress={() => navigation.navigate('Roadside')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.sos,
              wide && styles.sosWide,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={styles.sosIcon}>
              <Icon name="warning" size={22} color={colors.onPrimary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">
                Vehicle stopped on the road?
              </AppText>
              <AppText variant="small" color={colors.textSecondary}>
                Towing, jump start, flat tyre, fuel. Help near you.
              </AppText>
            </View>
            <Icon name="chevron-forward" size={20} color={colors.danger} />
          </Pressable>

          <SectionHeader title="All services" />
          <Card style={styles.grid}>
            {categories.map(c => (
              <CategoryTile
                key={c.id}
                category={c}
                onPress={() => openCategory(c)}
              />
            ))}
          </Card>
        </View>
      </View>

      {active.length ? (
        <>
          <SectionHeader
            title="Active bookings"
            action="See all"
            onAction={() => navigation.navigate('Orders')}
          />
          {active.map(o => (
            <Card
              key={o.id}
              style={styles.order}
              onPress={() =>
                navigation.navigate('OrderTracking', { orderId: o.id })
              }
            >
              <View style={styles.orderHead}>
                <AppText
                  variant="bodyStrong"
                  style={styles.flex}
                  numberOfLines={1}
                >
                  {categoryById(o.categoryId).name}
                </AppText>
                <AppText variant="bodyStrong">{formatINR(o.total)}</AppText>
              </View>
              <AppText variant="small" color={colors.textSecondary}>
                {o.business.name}, {o.vehicle.model}
              </AppText>
              <View style={styles.badgeRow}>
                <StatusBadge
                  status={o.status}
                  categoryId={o.categoryId}
                  payment={o.paymentMethod}
                />
              </View>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xxl,
  },
  loc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  locText: { flexShrink: 1 },
  searchCol: { padding: 0 },
  searchLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.surfaceAlt },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  searchText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: '100%',
    paddingHorizontal: spacing.lg,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 64,
  },
  sos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.dangerSoft,
  },
  sosWide: { marginTop: 0 },
  sosIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', padding: spacing.xs },
  order: { marginBottom: spacing.md, gap: 4 },
  orderHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badgeRow: { marginTop: spacing.sm },
});
