import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Gradient,
  Header,
  Icon,
  InfoBanner,
  Screen,
} from '../../components';
import { accentGradient, colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';

const TYPES = [
  {
    icon: 'cube',
    title: 'Seller / Supplier',
    body: 'Oil, coolant, brake pads, tyres, any spare part',
  },
  {
    icon: 'build',
    title: 'Garage / Mechanic',
    body: 'Workshops and specialist mechanics',
  },
  {
    icon: 'bicycle',
    title: 'Rider / Driver',
    body: 'Pickup and delivery partners',
  },
  {
    icon: 'document-text',
    title: 'RTO agent',
    body: 'Transfer, renewal and paperwork',
  },
  {
    icon: 'shield-checkmark',
    title: 'Insurance',
    body: 'Policies, renewals and claims',
  },
  {
    icon: 'car',
    title: 'Towing & roadside',
    body: 'Help for vehicles stopped on the road',
  },
];

const STEPS = [
  'Register with GST, PAN and bank details',
  'Upload documents for approval',
  'Add products, services and prices',
  'Get inquiries and send quotes',
];

export function BusinessPartnerScreen({
  navigation,
}: ScreenProps<'BusinessPartner'>) {
  return (
    <Screen
      header={<Header title="Business Partner" />}
      footer={
        <Button
          title="Continue as customer"
          variant="outline"
          onPress={() => navigation.replace('Main', { screen: 'Home' })}
        />
      }
    >
      <View style={styles.hero}>
        <Gradient colors={accentGradient} angle="diagonal" />
        <Icon name="storefront" size={40} color={colors.onAccent} />
        <AppText variant="h1" color={colors.onAccent} style={styles.heroTitle}>
          Grow your auto business with Autozo
        </AppText>
        <AppText variant="body" color={colors.onAccent}>
          Get inquiries from vehicle owners near you.
        </AppText>
      </View>

      <InfoBanner
        icon="time"
        tone="warning"
        text="The Business Partner app is being built next. Registration opens there, not in this customer app."
      />

      <AppText variant="h2" style={styles.section}>
        Who can join
      </AppText>
      <View style={styles.grid}>
        {TYPES.map(t => (
          <Card key={t.title} style={styles.type}>
            <Icon name={t.icon} size={22} color={colors.accent} />
            <AppText variant="bodyStrong" style={styles.typeTitle}>
              {t.title}
            </AppText>
            <AppText variant="small" color={colors.textSecondary}>
              {t.body}
            </AppText>
          </Card>
        ))}
      </View>

      <AppText variant="h2" style={styles.section}>
        How it works
      </AppText>
      {STEPS.map((s, i) => (
        <View key={s} style={styles.step}>
          <View style={styles.num}>
            <AppText variant="smallStrong" color={colors.onAccent}>
              {i + 1}
            </AppText>
          </View>
          <AppText variant="body" style={styles.flex}>
            {s}
          </AppText>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    padding: spacing.xxl,
    overflow: 'hidden',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  heroTitle: { marginTop: spacing.md, marginBottom: spacing.xs },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  type: { width: '47.5%', gap: 2 },
  typeTitle: { marginTop: spacing.sm },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  num: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
