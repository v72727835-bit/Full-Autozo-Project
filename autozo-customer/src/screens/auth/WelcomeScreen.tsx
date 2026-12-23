import React, { useEffect } from 'react';
import { Image, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppText,
  Button,
  Icon,
  LanguageToggle,
  PlateBadge,
  Screen,
} from '../../components';
import { logo } from '../../assets/images';
import { colors, palette, radius, spacing } from '../../theme';
import { useWide } from '../../utils/useWide';
import { ScreenProps } from '../../navigation/types';

const POINTS = [
  { icon: 'search', text: 'Find parts by number plate, VIN or model' },
  { icon: 'pricetags', text: 'Compare prices from nearby partners' },
  { icon: 'navigate', text: 'Track every booking live, step by step' },
];

export function WelcomeScreen({ navigation }: ScreenProps<'Welcome'>) {
  // In a wide window this text stands next to the login form (LoginSide).
  const wide = useWide();
  useEffect(() => {
    if (wide) navigation.replace('PhoneLogin');
  }, [wide, navigation]);
  return (
    <Screen
      edges={['bottom']}
      padded={false}
      footer={
        <Button
          title="Continue with mobile number"
          onPress={() => navigation.navigate('PhoneLogin')}
        />
      }
    >
      <StatusBar barStyle="light-content" />
      <SafeAreaView edges={['top']} style={styles.top}>
        <LanguageToggle />
        <Image
          source={logo}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="änshpäth User Portal"
        />
        <AppText variant="display" color={palette.white}>
          Parts, garage, towing, RTO & insurance
        </AppText>
        <AppText color={colors.onSelectedMuted} style={styles.sub}>
          One app for your vehicle
        </AppText>
      </SafeAreaView>
      {/* The plate sits across the edge: everything in the app starts from it. */}
      <View style={styles.plate}>
        <PlateBadge plate="MH12AB1234" size="lg" />
      </View>

      <View style={styles.points}>
        {POINTS.map(p => (
          <View key={p.icon} style={styles.point}>
            <Icon name={p.icon} size={22} color={colors.text} />
            <AppText style={styles.flex}>{p.text}</AppText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    backgroundColor: palette.ink,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.huge + spacing.lg,
  },
  logo: {
    width: 236,
    height: 98,
    marginTop: spacing.xxxl,
    marginBottom: spacing.xxxl,
  },
  sub: { marginTop: spacing.sm },
  plate: {
    marginTop: -28,
    marginLeft: spacing.xl,
    alignSelf: 'flex-start',
    borderRadius: radius.md,
  },
  points: {
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1 },
});
