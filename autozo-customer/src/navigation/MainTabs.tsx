import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components';
import { colors, typography } from '../theme';
import { TabParamList } from './types';
import { useLive } from '../services/live';
import { useWide } from '../utils/useWide';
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

export function MainTabs() {
  const t = useT();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const unread = useLive(
    s => s.state?.notifications.filter(n => !n.read).length ?? 0,
  );
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabel: t(LABELS[route.name]),
        tabBarLabelStyle: {
          ...typography.caption,
          fontSize: 12,
          lineHeight: 16,
        },
        tabBarStyle: {
          display: wide ? 'none' : 'flex',
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          height: 70 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarIcon: ({ focused, color }) => (
          <Icon
            name={ICONS[route.name][focused ? 0 : 1]}
            size={24}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Garage" component={GarageScreen} />
      <Tab.Screen name="Orders" component={OrdersScreen} />
      <Tab.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{ tabBarBadge: unread || undefined }}
      />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}
