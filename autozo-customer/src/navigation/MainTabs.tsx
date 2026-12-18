import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components';
import { colors, typography } from '../theme';
import { TabParamList } from './types';
import { useT } from '../i18n';
import { HomeScreen } from '../screens/home/HomeScreen';
import { GarageScreen } from '../screens/vehicle/GarageScreen';
import { OrdersScreen } from '../screens/order/OrdersScreen';
import { AlertsScreen } from '../screens/account/AlertsScreen';
import { AccountScreen } from '../screens/account/AccountScreen';

const Tab = createBottomTabNavigator<TabParamList>();

const ICONS: Record<keyof TabParamList, [string, string]> = {
  Home: ['home', 'home-outline'],
  Garage: ['car-sport', 'car-sport-outline'],
  Orders: ['receipt', 'receipt-outline'],
  Alerts: ['notifications', 'notifications-outline'],
  Account: ['person', 'person-outline'],
};

const LABELS: Record<keyof TabParamList, string> = {
  Home: 'Home',
  Garage: 'My vehicles',
  Orders: 'Bookings',
  Alerts: 'Alerts',
  Account: 'Account',
};

function TabIcon({
  name,
  focused,
  color,
}: {
  name: keyof TabParamList;
  focused: boolean;
  color: string;
}) {
  return (
    <View style={[styles.icon, focused && styles.iconOn]}>
      <Icon
        name={ICONS[name][focused ? 0 : 1]}
        size={22}
        color={focused ? colors.textOnLight : color}
      />
    </View>
  );
}

export function MainTabs() {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabel: t(LABELS[route.name]),
        tabBarLabelStyle: {
          ...typography.caption,
          letterSpacing: 0,
          fontSize: 11,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          height: 64 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarIcon: ({ focused, color }) => (
          <TabIcon name={route.name} focused={focused} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Garage" component={GarageScreen} />
      <Tab.Screen name="Orders" component={OrdersScreen} />
      <Tab.Screen name="Alerts" component={AlertsScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 48,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOn: { backgroundColor: colors.light },
});
