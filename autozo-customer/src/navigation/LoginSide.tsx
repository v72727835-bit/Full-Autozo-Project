import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { AppText, Icon, LanguageToggle } from '../components';
import { logo } from '../assets/images';
import { colors, palette, spacing } from '../theme';

const POINTS = [
  { icon: 'search', text: 'Find parts by number plate, VIN or model' },
  { icon: 'pricetags', text: 'Compare prices from nearby partners' },
  { icon: 'navigate', text: 'Track every booking live, step by step' },
];

/** What the Welcome page says, next to the login steps in a wide window. */
export function LoginSide() {
  return (
    <View style={styles.side}>
      <Image
        source={logo}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="änshpäth User Portal"
      />
      <View>
        <AppText variant="hero" color={palette.white} style={styles.title}>
          Parts, garage, towing, RTO & insurance
        </AppText>
        <View style={styles.points}>
          {POINTS.map(p => (
            <View key={p.icon} style={styles.point}>
              <Icon name={p.icon} size={22} color={palette.white} />
              <AppText color={colors.onSelectedMuted}>{p.text}</AppText>
            </View>
          ))}
        </View>
      </View>
      <View>
        <LanguageToggle />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  side: {
    width: '46%',
    maxWidth: 680,
    padding: 56,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    backgroundColor: palette.ink,
  },
  logo: { width: 236, height: 98 },
  title: { maxWidth: 480 },
  points: { marginTop: spacing.xxxl, gap: spacing.lg },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
});
