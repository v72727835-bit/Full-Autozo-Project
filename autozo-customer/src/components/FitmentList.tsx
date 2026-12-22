import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CatalogItem, CategoryId, PartSource } from '../types/models';
import { colors, radius, spacing } from '../theme';
import { getItems } from '../services/catalog.service';
import { useAsync } from '../utils/useAsync';
import { formatDuration, priceText } from '../utils/format';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n';
import { AppText } from './AppText';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { EmptyState, ErrorState, SkeletonBlock } from './States';

type Props = {
  categoryId: CategoryId;
  selected: Record<string, CatalogItem>;
  onToggle: (item: CatalogItem) => void;
};

const SOURCES: (PartSource | 'All')[] = ['All', 'OEM', 'OES', 'Aftermarket'];

/** Parts and services of one category: what shops nearby sell, then what people usually ask for. */
export function FitmentList({ categoryId, selected, onToggle }: Props) {
  const t = useT();
  const location = useAppStore(s => s.location);
  const { data, loading, error, reload } = useAsync(
    () => getItems(categoryId, location),
    [categoryId, location?.pincode],
  );
  const [source, setSource] = useState<PartSource | 'All'>('All');
  const hasSources = (data ?? []).some(i => i.sources?.length);

  const groups = useMemo(() => {
    const list = (data ?? []).filter(
      i => source === 'All' || i.sources?.includes(source),
    );
    const map = new Map<string, CatalogItem[]>();
    list.forEach(i => map.set(i.group, [...(map.get(i.group) ?? []), i]));
    return [...map.entries()];
  }, [data, source]);

  if (loading)
    return (
      <View style={styles.pad}>
        <SkeletonBlock height={72} />
        <SkeletonBlock height={72} />
        <SkeletonBlock height={72} />
      </View>
    );
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.length)
    return (
      <EmptyState
        icon="cube-outline"
        title="Nothing listed yet"
        body="Send a request anyway. Partners near you will reply with what they have."
      />
    );

  return (
    <View>
      {hasSources ? (
        <View style={styles.sources}>
          {SOURCES.map(s => (
            <Chip
              key={s}
              size="sm"
              label={s}
              selected={source === s}
              onPress={() => setSource(s)}
            />
          ))}
        </View>
      ) : null}
      {groups.map(([group, items]) => (
        <View key={group} style={styles.group}>
          <AppText variant="h3" style={styles.groupTitle}>
            {group}
          </AppText>
          {items.map(item => {
            const on = !!selected[item.id];
            return (
              <Pressable
                key={item.id}
                onPress={() => onToggle(item)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={[item.name, priceText(item)]
                  .filter(Boolean)
                  .join(', ')}
                style={({ pressed }) => [
                  styles.item,
                  on && styles.itemOn,
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{item.name}</AppText>
                  {item.shops ? (
                    <AppText
                      variant="small"
                      color={colors.textSecondary}
                      translate={false}
                    >
                      {[
                        priceText(item),
                        item.brands?.[0],
                        item.partNumber,
                        formatDuration(item.durationMins),
                        t(item.shops === 1 ? '1 shop' : '{n} shops', {
                          n: item.shops,
                        }),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </AppText>
                  ) : null}
                  {item.note ? (
                    <AppText variant="small" color={colors.textSecondary}>
                      {item.note}
                    </AppText>
                  ) : null}
                  {item.sources?.length ? (
                    <View style={styles.tags}>
                      {item.sources.map(s => (
                        <View key={s} style={styles.tag}>
                          <AppText
                            variant="caption"
                            color={colors.textSecondary}
                          >
                            {s}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
                <View style={[styles.check, on && styles.checkOn]}>
                  {on ? (
                    <Icon name="checkmark" size={18} color={colors.onPrimary} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingTop: spacing.md },
  sources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  group: { marginBottom: spacing.md },
  groupTitle: { marginBottom: spacing.sm, marginTop: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  itemOn: { borderColor: colors.primary, backgroundColor: colors.surface },
  flex: { flex: 1, gap: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  tag: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    height: 22,
    justifyContent: 'center',
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
