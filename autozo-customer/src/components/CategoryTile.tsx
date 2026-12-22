import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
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
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <Icon name={category.icon} size={24} color={colors.text} />
      <AppText variant="smallStrong" align="center" numberOfLines={1}>
        {category.short}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '25%',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  pressed: { backgroundColor: colors.surfaceRaised },
});
