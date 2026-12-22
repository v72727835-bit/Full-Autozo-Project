import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Screen,
  SegmentedTabs,
  SkeletonBlock,
  StatusBadge,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { RootStackParamList } from '../../navigation/types';
import { listInquiries, listOrders } from '../../services/marketplace.service';
import { categoryById } from '../../data/catalog';
import { Inquiry, Order } from '../../types/models';
import { formatINR, timeAgo } from '../../utils/format';
import { useT } from '../../i18n';

type Tab = 'active' | 'requests' | 'past';

export function OrdersScreen() {
  const t = useT();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [tab, setTab] = useState<Tab>('active');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [o, i] = await Promise.all([listOrders(), listInquiries()]);
      setOrders(o);
      setInquiries(i.filter(x => x.status === 'Quoted' || x.status === 'Sent'));
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load bookings');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const active = (orders ?? []).filter(
    o => !['Closed', 'Cancelled', 'Completed'].includes(o.status),
  );
  const past = (orders ?? []).filter(o =>
    ['Closed', 'Cancelled', 'Completed'].includes(o.status),
  );

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <AppText variant="h1" style={styles.title}>
        Bookings
      </AppText>
      <SegmentedTabs<Tab>
        tabs={[
          {
            key: 'active',
            label: `${t('Active')}${
              active.length ? ` (${active.length})` : ''
            }`,
          },
          {
            key: 'requests',
            label: `${t('Requests')}${
              inquiries.length ? ` (${inquiries.length})` : ''
            }`,
          },
          { key: 'past', label: 'Past' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={styles.list}>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : orders === null ? (
          <>
            <SkeletonBlock height={110} />
            <SkeletonBlock height={110} />
          </>
        ) : tab === 'requests' ? (
          inquiries.length ? (
            inquiries.map(i => (
              <Card
                key={i.id}
                style={styles.card}
                onPress={() =>
                  navigation.navigate('Quotes', { inquiryId: i.id })
                }
              >
                <View style={styles.head}>
                  <CatIcon id={i.categoryId} />
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">
                      {categoryById(i.categoryId).name}
                    </AppText>
                    <AppText
                      variant="small"
                      color={colors.textSecondary}
                      numberOfLines={1}
                    >
                      {i.items.map(x => x.name).join(', ') || i.note},{' '}
                      {i.vehicle.model}
                    </AppText>
                  </View>
                </View>
                <View style={styles.foot}>
                  <View style={styles.quotePill}>
                    <AppText variant="smallStrong" color={colors.link}>
                      {i.quoteCount
                        ? t(
                            i.quoteCount === 1
                              ? '1 quote, open'
                              : '{n} quotes, compare',
                            { n: i.quoteCount },
                          )
                        : t('Waiting for quotes')}
                    </AppText>
                  </View>
                  <AppText variant="small" color={colors.textMuted}>
                    {timeAgo(i.createdAt)}
                  </AppText>
                </View>
              </Card>
            ))
          ) : (
            <EmptyState
              icon="paper-plane-outline"
              title="No open requests"
              body="Requests waiting for your decision show here."
            />
          )
        ) : (tab === 'active' ? active : past).length ? (
          (tab === 'active' ? active : past).map(o => (
            <Card
              key={o.id}
              style={styles.card}
              onPress={() =>
                navigation.navigate('OrderTracking', { orderId: o.id })
              }
            >
              <View style={styles.head}>
                <CatIcon id={o.categoryId} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">
                    {categoryById(o.categoryId).name}
                  </AppText>
                  <AppText
                    variant="small"
                    color={colors.textSecondary}
                    numberOfLines={1}
                  >
                    {o.business.name}, {o.vehicle.model}
                  </AppText>
                </View>
                <AppText variant="bodyStrong">{formatINR(o.total)}</AppText>
              </View>
              <View style={styles.foot}>
                <StatusBadge
                  status={o.status}
                  categoryId={o.categoryId}
                  payment={o.paymentMethod}
                />
                <AppText variant="small" color={colors.textMuted}>
                  {timeAgo(o.createdAt)}
                </AppText>
              </View>
            </Card>
          ))
        ) : (
          <EmptyState
            icon="receipt-outline"
            title={tab === 'active' ? 'No active bookings' : 'No past bookings'}
            body="Search your vehicle, compare quotes and book. Your bookings show here."
            action="Find parts & services"
            onAction={() =>
              navigation.navigate('VehicleSearch', { mode: 'plate' })
            }
          />
        )}
      </View>
    </Screen>
  );
}

function CatIcon({ id }: { id: Parameters<typeof categoryById>[0] }) {
  const c = categoryById(id);
  return (
    <View style={[styles.icon, { backgroundColor: c.tint }]}>
      <Icon name={c.icon} size={20} color={colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: spacing.md, marginBottom: spacing.lg },
  list: { marginTop: spacing.lg },
  card: { marginBottom: spacing.md, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quotePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    height: 28,
    borderRadius: radius.sm,
    justifyContent: 'center',
  },
});
