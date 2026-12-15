import React from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '../theme';
import { formatPlate } from '../utils/format';
import { AppText } from './AppText';

/** Indian number plate look: white plate, black text, blue IND strip. */
export function PlateBadge({
  plate,
  size = 'md',
}: {
  plate?: string;
  size?: 'md' | 'sm';
}) {
  if (!plate) return null;
  const sm = size === 'sm';
  return (
    <View
      style={[styles.plate, sm && styles.sm]}
      accessibilityLabel={`Number plate ${formatPlate(plate)}`}
    >
      <View style={[styles.ind, sm && styles.indSm]}>
        <AppText variant="caption" color="#FFFFFF" style={styles.indText}>
          IND
        </AppText>
      </View>
      <AppText
        variant={sm ? 'smallStrong' : 'h3'}
        color="#0B0B12"
        style={styles.text}
      >
        {formatPlate(plate)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: '#0B0B12',
    overflow: 'hidden',
    height: 34,
  },
  sm: { height: 26 },
  ind: {
    backgroundColor: '#1E3A8A',
    height: '100%',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  indSm: { paddingHorizontal: 4 },
  indText: { fontSize: 9 },
  text: { paddingHorizontal: spacing.sm, letterSpacing: 1 },
});
