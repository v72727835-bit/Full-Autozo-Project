import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Gradient,
  Icon,
  LanguageToggle,
  Screen,
} from '../../components';
import { colors, heroGradient, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useT } from '../../i18n';

const POINTS = [
  { icon: 'search', text: 'Find parts by number plate, VIN or model' },
  { icon: 'pricetags', text: 'Compare prices from nearby partners' },
  { icon: 'navigate', text: 'Track every booking live, step by step' },
];

export function WelcomeScreen({ navigation }: ScreenProps<'Welcome'>) {
  const t = useT();
  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button
          title="Continue with mobile number"
          iconRight="arrow-forward"
          onPress={() => navigation.navigate('PhoneLogin')}
        />
      }
    >
      <View style={styles.brandRow}>
        <View style={styles.logo}>
          <Icon name="car-sport" size={22} color={colors.textOnLight} />
        </View>
        <AppText variant="h2">AUTOZO</AppText>
        <LanguageToggle />
      </View>

      <View style={styles.hero}>
        <Gradient colors={heroGradient} angle="diagonal" />
        <AppText variant="caption" color={colors.textOnLightSecondary}>
          ONE APP FOR YOUR VEHICLE
        </AppText>
        <AppText
          variant="display"
          color={colors.textOnLight}
          style={styles.heroTitle}
        >
          {t('Parts, garage, towing, RTO & insurance')}
        </AppText>
        <View style={styles.heroIcon}>
          <Icon name="car-sport" size={96} color="rgba(11,11,18,0.85)" />
        </View>
      </View>

      <View style={styles.points}>
        {POINTS.map(p => (
          <View key={p.icon} style={styles.point}>
            <View style={styles.pointIcon}>
              <Icon name={p.icon} size={18} color={colors.violet} />
            </View>
            <AppText
              variant="body"
              color={colors.textSecondary}
              style={styles.flex}
            >
              {p.text}
            </AppText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    marginTop: spacing.xxl,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    minHeight: 280,
    overflow: 'hidden',
  },
  heroTitle: { marginTop: spacing.sm, maxWidth: 260 },
  heroIcon: { position: 'absolute', right: 16, bottom: 8, opacity: 0.9 },
  points: { marginTop: spacing.xxl, gap: spacing.lg },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pointIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
