import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** Square tile with a first letter or an icon: partners, vehicle brands, categories, people. */
export function Monogram({
  name,
  icon,
  size = 44,
}: {
  name?: string;
  icon?: string;
  size?: number;
}) {
  return (
    <View style={[styles.tile, { width: size, height: size }]}>
      {name ? (
        <AppText variant="h3" translate={false}>
          {name.trim().slice(0, 1).toUpperCase()}
        </AppText>
      ) : (
        <Icon name={icon ?? 'person'} size={Math.round(size * 0.5)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
