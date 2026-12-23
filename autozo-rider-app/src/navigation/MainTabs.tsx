import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components';
import { colors, typography } from '../theme';
import { useData } from '../services/session';
import { isActive, isOffer, unreadCount } from '../services/rider';
import { useT } from '../i18n';
import { HomeScreen } from '../screens/HomeScreen';
import { JobsScreen } from '../screens/JobsScreen';
import { EarningsScreen } from '../screens/EarningsScreen';
import { MessagesScreen } from '../screens/MessagesScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

const ICONS: Record<keyof TabParamList, string> = {
  Home: 'home',
  Jobs: 'bicycle',
  Earnings: 'wallet',
  Messages: 'chatbubbles',
  Profile: 'person',
};

export function MainTabs() {
  const t = useT();
  const { bottom } = useSafeAreaInsets();
  const d = useData();
  const jobs = d.jobs.filter(j => isOffer(j) || isActive(j)).length;
  const badge = {
    tabBarBadgeStyle: {
      ...typography.caption,
      backgroundColor: colors.go,
      color: colors.onGo,
    },
  };
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...badge,
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabel: t(route.name),
        tabBarLabelStyle: { ...typography.caption, letterSpacing: 0 },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          height: 68 + bottom,
          paddingTop: 6,
          paddingBottom: 6 + bottom,
        },
        tabBarIcon: ({ focused, color }) => (
          <Icon
            name={focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`}
            size={25}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen
        name="Jobs"
        component={JobsScreen}
        options={{ tabBarBadge: jobs || undefined }}
      />
      <Tab.Screen name="Earnings" component={EarningsScreen} />
      <Tab.Screen
        name="Messages"
        component={MessagesScreen}
        options={{ tabBarBadge: unreadCount(d) || undefined }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
