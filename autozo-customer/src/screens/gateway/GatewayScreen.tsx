import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Icon, PlateBadge, Screen } from '../../components';
import { colors, palette, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useWide } from '../../utils/useWide';
import { useAppStore } from '../../store/useAppStore';

/** Shop, workshop, rider, RTO, insurance. */
const TRADES = [
  'storefront',
  'build',
  'bicycle',
  'document-text',
  'shield-checkmark',
];

/**
 * Client's step 4: one screen, half Business Partner and half Customer.
 * This is the customer app, so the Business half leads to the partner app page.
 */
export function GatewayScreen({ navigation }: ScreenProps<'Gateway'>) {
  const location = useAppStore(s => s.location);
  const wide = useWide();
  return (
    <Screen
      wide
      scroll={false}
      edges={['top', 'bottom']}
      contentStyle={[styles.content, wide && styles.contentWide]}
    >
      <Pressable
        onPress={() => navigation.navigate('LocationSetup', { mode: 'change' })}
        style={styles.loc}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Change location"
      >
        <Icon name="location" size={18} color={colors.text} />
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
          {location
            ? `${location.area || location.city}, ${location.pincode}`
            : 'Set location'}
        </AppText>
        <Icon name="chevron-down" size={16} color={colors.textSecondary} />
      </Pressable>

      <View style={[styles.halves, wide && styles.halvesWide]}>
        <Half
          label="Business Partner"
          title="I sell or serve vehicles"
          body="Seller, supplier, garage, mechanic, rider, RTO and insurance partners"
          art={
            <View style={styles.trades}>
              {TRADES.map(name => (
                <Icon key={name} name={name} size={30} color={palette.navy} />
              ))}
            </View>
          }
          onPress={() => navigation.navigate('BusinessPartner')}
        />

        <Half
          dark
          label="Customer"
          title="I own a vehicle"
          body="Search by number plate, VIN or model. Get parts, service and help near you."
          art={<PlateBadge plate="MH12AB1234" size="lg" />}
          onPress={() => navigation.replace('Main', { screen: 'Home' })}
        />
      </View>
    </Screen>
  );
}

function Half({
  label,
  title,
  body,
  art,
  onPress,
  dark,
}: {
  label: string;
  title: string;
  body: string;
  art: React.ReactNode;
  onPress: () => void;
  dark?: boolean;
}) {
  const fg = dark ? palette.white : colors.text;
  const fg2 = dark ? colors.onSelectedMuted : colors.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${title}`}
      style={({ pressed }) => [
        styles.half,
        dark && styles.dark,
        pressed && styles.pressed,
      ]}
    >
      {art}
      <View style={styles.flex} />
      <AppText variant="h1" color={fg}>
        {title}
      </AppText>
      <AppText color={fg2} style={styles.body}>
        {body}
      </AppText>
      <View style={[styles.go, dark && styles.goMain]}>
        <AppText
          variant="bodyStrong"
          color={dark ? colors.onGo : colors.text}
          style={styles.flex}
        >
          {label}
        </AppText>
        <Icon
          name="chevron-forward"
          size={20}
          color={dark ? colors.onGo : colors.text}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.lg },
  loc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
  contentWide: { justifyContent: 'center' },
  halves: { flex: 1, gap: spacing.md },
  halvesWide: { flexDirection: 'row', flexGrow: 0, flexBasis: 420 },
  trades: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 56,
    alignItems: 'center',
  },
  shrink: { flexShrink: 1 },
  half: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    backgroundColor: colors.surface,
  },
  dark: { backgroundColor: palette.ink },
  pressed: { opacity: 0.88 },
  flex: { flex: 1 },
  body: { marginTop: spacing.xs },
  go: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  goMain: { backgroundColor: colors.go },
});
