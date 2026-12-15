import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Category } from '../types/models';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

export function CategoryTile({
  category,
  onPress,
}: {
  category: Category;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={category.name}
      style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={[styles.icon, { backgroundColor: category.tint }]}>
        <Icon name={category.icon} size={22} color={colors.textOnLight} />
      </View>
      <AppText variant="smallStrong" align="center" numberOfLines={1}>
        {category.short}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '20%',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  icon: {
    width: 54,
    height: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
