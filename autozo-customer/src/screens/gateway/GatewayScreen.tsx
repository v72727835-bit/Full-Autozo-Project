import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Gradient, Icon, Screen } from '../../components';
import {
  accentGradient,
  colors,
  heroGradient,
  radius,
  spacing,
} from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n';

const PARTNER_TYPES = [
  'Seller',
  'Supplier',
  'Garage',
  'Mechanic',
  'Rider',
  'RTO',
  'Insurance',
];

/**
 * Client's step 4: one screen, half Business Partner and half Customer.
 * This is the customer app, so the Business half leads to the partner app page.
 */
export function GatewayScreen({ navigation }: ScreenProps<'Gateway'>) {
  const location = useAppStore(s => s.location);
  return (
    <Screen
      scroll={false}
      edges={['top', 'bottom']}
      contentStyle={styles.content}
    >
      <View style={styles.top}>
        <AppText variant="h2">Welcome to AUTOZO</AppText>
        <Pressable
          onPress={() =>
            navigation.navigate('LocationSetup', { mode: 'change' })
          }
          style={styles.loc}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Change location"
        >
          <Icon name="location" size={16} color={colors.violet} />
          <AppText
            variant="smallStrong"
            color={colors.textSecondary}
            numberOfLines={1}
          >
            {location
              ? `${location.area || location.city}, ${location.pincode}`
              : 'Set location'}
          </AppText>
        </Pressable>
      </View>

      <Half
        label="Business Partner"
        title="I sell or serve vehicles"
        body="Seller, supplier, garage, mechanic, rider, RTO and insurance partners"
        icon="storefront"
        gradient={accentGradient}
        tags={PARTNER_TYPES}
        onPress={() => navigation.navigate('BusinessPartner')}
      />

      <Half
        label="Customer"
        title="I own a vehicle"
        body="Search by number plate, VIN or model. Get parts, service and help near you."
        icon="car-sport"
        gradient={heroGradient}
        tags={['Number plate', 'VIN / Chassis', 'Brand · Model · Year']}
        onPress={() => navigation.replace('Main', { screen: 'Home' })}
        primary
      />
    </Screen>
  );
}

function Half({
  label,
  title,
  body,
  icon,
  gradient,
  tags,
  onPress,
  primary,
}: {
  label: string;
  title: string;
  body: string;
  icon: string;
  gradient: string[];
  tags: string[];
  onPress: () => void;
  primary?: boolean;
}) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${title}`}
      style={({ pressed }) => [
        styles.half,
        { transform: [{ scale: pressed ? 0.985 : 1 }] },
      ]}
    >
      <Gradient colors={gradient} angle="diagonal" />
      <View style={styles.halfHead}>
        <View style={styles.label}>
          <AppText variant="caption" color={colors.text}>
            {t(label).toUpperCase()}
          </AppText>
        </View>
        <View style={styles.go}>
          <Icon name="arrow-forward" size={22} color={colors.text} />
        </View>
      </View>
      <View style={styles.flex} />
      <Icon name={icon} size={primary ? 64 : 52} color="rgba(11,11,18,0.85)" />
      <AppText variant="h1" color={colors.textOnLight} style={styles.halfTitle}>
        {title}
      </AppText>
      <AppText
        variant="small"
        color={colors.textOnLightSecondary}
        style={styles.halfBody}
      >
        {body}
      </AppText>
      <View style={styles.tags}>
        {tags.map(tag => (
          <View key={tag} style={styles.tag}>
            <AppText variant="caption" color={colors.textOnLight}>
              {tag}
            </AppText>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.lg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  loc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    height: 34,
    borderRadius: radius.pill,
    maxWidth: 180,
  },
  half: {
    flex: 1,
    borderRadius: radius.xl,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  halfHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.md,
    height: 28,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  go: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  halfTitle: { marginTop: spacing.sm },
  halfBody: { marginTop: 2 },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.md,
  },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.55)',
    paddingHorizontal: spacing.sm,
    height: 24,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
});
