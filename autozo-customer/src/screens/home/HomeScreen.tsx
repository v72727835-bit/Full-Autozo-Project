import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  CategoryTile,
  Icon,
  IconButton,
  Screen,
  SectionHeader,
  StatusBadge,
  VehicleHero,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { RootStackParamList, TabParamList } from '../../navigation/types';
import { useAppStore, useDefaultVehicle } from '../../store/useAppStore';
import { CATEGORIES, categoryById } from '../../mocks/catalog';
import { Category, Order, SearchMode } from '../../types/models';
import { listOrders, unreadCount } from '../../services/marketplace.service';
import { formatINR } from '../../utils/format';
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
    title: 'Brand · Model · Year',
    hint: 'Pick from list',
  },
];

export function HomeScreen({ navigation }: Props) {
  const t = useT();
  const user = useAppStore(s => s.user);
  const location = useAppStore(s => s.location);
  const vehicle = useDefaultVehicle();
  const [active, setActive] = useState<Order[]>([]);
  const [unread, setUnread] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const orders = await listOrders();
    setActive(
      orders
        .filter(o => !['Closed', 'Cancelled'].includes(o.status))
        .slice(0, 2),
    );
    setUnread(unreadCount());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openCategory = (c: Category) => {
    if (c.id === 'towing') return navigation.navigate('Roadside');
    if (c.id === 'rto' || c.id === 'insurance' || c.id === 'warranty')
      return navigation.navigate('DocumentService', { categoryId: c.id });
    navigation.navigate('Category', {
      categoryId: c.id,
      vehicle: vehicle ?? undefined,
    });
  };

  const firstName = user?.name?.split(' ')[0];

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <View style={styles.top}>
        <View style={styles.flex}>
          <AppText variant="h1" style={styles.hello}>
            <AppText variant="h1" style={styles.helloLight}>
              Hello{' '}
            </AppText>
            {firstName || 'there'}
          </AppText>
          <Pressable
            onPress={() =>
              navigation.navigate('LocationSetup', { mode: 'change' })
            }
            style={styles.loc}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Change location"
          >
            <Icon name="location" size={15} color={colors.violet} />
            <AppText
              variant="smallStrong"
              color={colors.textSecondary}
              numberOfLines={1}
            >
              {location
                ? `${location.area || location.city} · ${location.pincode}`
                : 'Set your location'}
            </AppText>
            <Icon name="chevron-down" size={14} color={colors.textSecondary} />
          </Pressable>
        </View>
        <IconButton
          icon="notifications-outline"
          label="Notifications"
          badge={unread}
          onPress={() => navigation.navigate('Alerts')}
        />
        <IconButton
          icon="search"
          label="Search parts and services"
          variant="light"
          onPress={() => navigation.navigate('PartSearch')}
        />
      </View>

      <Pressable
        onPress={() => navigation.navigate('PartSearch')}
        accessibilityRole="search"
        accessibilityLabel="Search part, part number, brand or service"
        style={({ pressed }) => [
          styles.searchBar,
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
      <View style={styles.searchCol}>
        {SEARCH_MODES.map(m => (
          <Card
            key={m.mode}
            onPress={() =>
              navigation.navigate('VehicleSearch', { mode: m.mode })
            }
            style={styles.searchRow}
            accessibilityLabel={`Search by ${m.title}`}
          >
            <View style={styles.searchIcon}>
              <Icon name={m.icon} size={20} color={colors.textOnLight} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">
                {t('Search by {x}', { x: t(m.title) })}
              </AppText>
              <AppText variant="small" color={colors.textSecondary}>
                {m.hint}
              </AppText>
            </View>
            <Icon name="arrow-forward" size={20} color={colors.textSecondary} />
          </Card>
        ))}
      </View>

      <Pressable
        onPress={() => navigation.navigate('Roadside')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.sos, { opacity: pressed ? 0.85 : 1 }]}
      >
        <View style={styles.sosIcon}>
          <Icon name="warning" size={22} color={colors.bg} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Vehicle stopped on the road?</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            Towing, jump start, flat tyre, fuel. Help near you.
          </AppText>
        </View>
        <Icon name="chevron-forward" size={20} color={colors.danger} />
      </Pressable>

      <SectionHeader title="All services" />
      <View style={styles.grid}>
        {CATEGORIES.map(c => (
          <CategoryTile
            key={c.id}
            category={c}
            onPress={() => openCategory(c)}
          />
        ))}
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
                {o.business.name} · {o.vehicle.model}
              </AppText>
              <View style={styles.badgeRow}>
                <StatusBadge status={o.status} categoryId={o.categoryId} />
              </View>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    marginBottom: spacing.xl,
  },
  flex: { flex: 1 },
  hello: { fontWeight: '800' },
  helloLight: { fontWeight: '400' },
  loc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  searchCol: { gap: spacing.sm },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  searchIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.35)',
  },
  sosIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  order: { marginBottom: spacing.md, gap: 4 },
  orderHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badgeRow: { marginTop: spacing.sm },
});
