import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';

type Tab<T extends string> = { key: T; label: string; count?: number };

/** Sits in the black header, so it stays in view while the list scrolls. */
export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Tab<T>[];
  value: T;
  onChange: (k: T) => void;
}) {
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {tabs.map(t => {
        const on = t.key === value;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(t.key)}
            style={[styles.tab, on && styles.on]}
          >
            <AppText
              variant="smallStrong"
              color={on ? colors.text : colors.onSelectedMuted}
              numberOfLines={1}
            >
              {t.label}
            </AppText>
            {t.count ? (
              <AppText
                variant="caption"
                color={on ? colors.go : colors.onSelected}
              >
                {t.count}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.inkLift,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.xs,
  },
  on: { backgroundColor: colors.surface },
});
