import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Chip,
  EmptyState,
  Icon,
  Screen,
  SkeletonBlock,
  statusTone,
  TabHeader,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { RootStackParamList } from '../../navigation/types';
import { refresh, useLive } from '../../services/live';
import { markAllRead } from '../../services/marketplace.service';
import { CATEGORIES, categoryById } from '../../data/catalog';
import { AppNotification, CategoryId } from '../../types/models';
import { timeAgo } from '../../utils/format';

/** Every change on a request or booking, by service. */
export function AlertsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const items = useLive(s => s.state?.notifications ?? null);
  const [filter, setFilter] = useState<CategoryId | 'all'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => refresh().catch(() => {}), []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        if (useLive.getState().state?.notifications.some(n => !n.read))
          markAllRead();
      };
    }, [load]),
  );

  const usedCats = useMemo(
    () =>
      CATEGORIES.filter(c => (items ?? []).some(n => n.categoryId === c.id)),
    [items],
  );
  const shown = (items ?? []).filter(
    n => filter === 'all' || n.categoryId === filter,
  );

  const open = (n: AppNotification) => {
    if (n.orderId) navigation.navigate('OrderTracking', { orderId: n.orderId });
    else if (n.inquiryId)
      navigation.navigate('Quotes', { inquiryId: n.inquiryId });
    else if (n.type === 'chat')
      navigation.navigate('Chat', { title: 'Our support team' });
  };

  return (
    <Screen
      header={
        <TabHeader title="Notifications">
          {usedCats.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filters}
              contentContainerStyle={styles.filterRow}
            >
              <Chip
                label="All"
                selected={filter === 'all'}
                onPress={() => setFilter('all')}
              />
              {usedCats.map(c => (
                <Chip
                  key={c.id}
                  label={c.short}
                  icon={c.icon}
                  selected={filter === c.id}
                  onPress={() => setFilter(c.id)}
                />
              ))}
            </ScrollView>
          ) : null}
        </TabHeader>
      }
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      {items === null ? (
        <>
          <SkeletonBlock height={76} />
          <SkeletonBlock height={76} />
        </>
      ) : shown.length ? (
        shown.map(n => {
          const tone = statusTone(n.status);
          const c = n.categoryId ? categoryById(n.categoryId) : null;
          return (
            <Pressable
              key={n.id}
              onPress={() => open(n)}
              style={({ pressed }) => [
                styles.item,
                !n.read && styles.unread,
                { opacity: pressed ? 0.85 : 1 },
              ]}
              accessibilityRole="button"
            >
              <View style={[styles.icon, { backgroundColor: tone.bg }]}>
                <Icon
                  name={c?.icon ?? 'chatbubble-ellipses'}
                  size={20}
                  color={tone.fg}
                />
              </View>
              <View style={styles.flex}>
                <View style={styles.row}>
                  <AppText
                    variant="bodyStrong"
                    style={styles.flex}
                    numberOfLines={1}
                  >
                    {n.title}
                  </AppText>
                  <AppText variant="small" color={colors.textMuted}>
                    {timeAgo(n.at)}
                  </AppText>
                </View>
                <AppText variant="small" color={colors.textSecondary}>
                  {n.body}
                </AppText>
                {c ? (
                  <AppText
                    variant="caption"
                    color={colors.textMuted}
                    style={styles.cat}
                  >
                    {c.name}
                  </AppText>
                ) : null}
              </View>
              {!n.read ? <View style={styles.dot} /> : null}
            </Pressable>
          );
        })
      ) : (
        <EmptyState
          icon="notifications-outline"
          title="All caught up"
          body="Quotes, payment, work progress and delivery updates for every service show up here."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { marginHorizontal: -20 },
  filterRow: { gap: spacing.sm, paddingHorizontal: 20 },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.sm,
  },
  unread: { backgroundColor: colors.surface },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cat: { marginTop: 6 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 6,
  },
});
