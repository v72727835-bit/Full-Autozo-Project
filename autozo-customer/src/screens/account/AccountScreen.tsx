import React from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  Divider,
  Icon,
  ListRow,
  Screen,
  Monogram,
} from '../../components';
import { colors, spacing } from '../../theme';
import { RootStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { androidAppUrl } from '../../config/androidApp';
import { formatPhone } from '../../utils/format';
import { logOut } from '../../services/session';
import { useT } from '../../i18n';

export function AccountScreen() {
  const t = useT();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAppStore(s => s.user);
  const location = useAppStore(s => s.location);
  const vehicles = useAppStore(s => s.vehicles.length);
  const addresses = useAppStore(s => s.addresses.length);

  const logout = () =>
    Alert.alert(
      t('Log out?'),
      t('Your vehicles and bookings are here again when you log in.'),
      [
        { text: t('Stay'), style: 'cancel' },
        {
          text: t('Log out'),
          style: 'destructive',
          onPress: logOut,
        },
      ],
    );

  return (
    <Screen>
      <AppText variant="h1" style={styles.title}>
        Account
      </AppText>
      <Card
        style={styles.profile}
        onPress={() => navigation.navigate('EditProfile')}
        accessibilityLabel="Edit profile"
      >
        <Monogram name={user?.name} size={56} />
        <View style={styles.flex}>
          <AppText variant="h3">{user?.name || 'Add your name'}</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {user ? formatPhone(user.phone) : ''}
          </AppText>
        </View>
        <Icon name="create-outline" size={20} color={colors.textSecondary} />
      </Card>

      <Card style={styles.menu}>
        <ListRow
          icon="car-sport-outline"
          title="My vehicles"
          subtitle={t('{n} saved', { n: vehicles })}
          onPress={() => navigation.navigate('Main', { screen: 'Garage' })}
        />
        <Divider />
        <ListRow
          icon="location-outline"
          title="Location"
          subtitle={
            location
              ? `${location.area || location.city}, ${location.pincode}`
              : 'Not set'
          }
          onPress={() =>
            navigation.navigate('LocationSetup', { mode: 'change' })
          }
        />
        <Divider />
        <ListRow
          icon="home-outline"
          title="Saved addresses"
          subtitle={t('{n} saved', { n: addresses })}
          onPress={() => navigation.navigate('Addresses')}
        />
        <Divider />
        <ListRow
          icon="receipt-outline"
          title="Bookings & invoices"
          onPress={() => navigation.navigate('Main', { screen: 'Orders' })}
        />
      </Card>

      <Card style={styles.menu}>
        <ListRow
          icon="settings-outline"
          title="Settings"
          subtitle="Messages, language, account"
          onPress={() => navigation.navigate('Settings')}
        />
        <Divider />
        <ListRow
          icon="flag-outline"
          title="My complaints"
          subtitle="Report a problem, see its status"
          onPress={() => navigation.navigate('Complaints')}
        />
        <Divider />
        <ListRow
          icon="help-buoy-outline"
          title="Help & support"
          onPress={() => navigation.navigate('Help')}
        />
        <Divider />
        <ListRow
          icon="storefront-outline"
          title="Become a business partner"
          onPress={() => navigation.navigate('BusinessPartner')}
        />
        {androidAppUrl ? (
          <>
            <Divider />
            <ListRow
              icon="logo-android"
              title="Get the Android app"
              onPress={() => Linking.openURL(androidAppUrl!)}
            />
          </>
        ) : null}
      </Card>

      <Card style={styles.menu}>
        <ListRow
          icon="log-out-outline"
          title="Log out"
          danger
          onPress={logout}
        />
      </Card>
      <AppText
        variant="small"
        color={colors.textMuted}
        align="center"
        style={styles.version}
      >
        änshpäth customer app, version 1.0.0
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: spacing.md, marginBottom: spacing.lg },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  menu: { marginTop: spacing.lg, paddingVertical: spacing.xs },
  version: { marginTop: spacing.xxl },
});
