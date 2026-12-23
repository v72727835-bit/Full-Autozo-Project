import React from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { useStore } from '../store';
import { useSession } from '../services/session';
import { useDuty } from '../services/location';
import { StartScreen } from '../screens/StartScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { VerifyOtpScreen } from '../screens/VerifyOtpScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { JobScreen } from '../screens/JobScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { PayoutScreen } from '../screens/PayoutScreen';
import { BankScreen } from '../screens/BankScreen';
import { VehicleScreen } from '../screens/VehicleScreen';
import { DocumentsScreen } from '../screens/DocumentsScreen';
import { linking } from './links';
import { MainTabs } from './MainTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.surface,
    text: colors.text,
    border: colors.divider,
  },
};

/** Login, then registration, then the app. Which pages exist depends on the login, so back never returns to it. */
export function RootNavigator() {
  useSession();
  useDuty();
  const hydrated = useStore(s => s.hydrated);
  const token = useStore(s => s.token);
  const loaded = useStore(s => !!s.data);
  const registered = useStore(s => !!s.data?.rider);

  if (!hydrated || (token && !loaded)) return <StartScreen />;
  return (
    <NavigationContainer
      theme={theme}
      linking={registered ? linking : undefined}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        {!token ? (
          <Stack.Group>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="VerifyOtp" component={VerifyOtpScreen} />
          </Stack.Group>
        ) : !registered ? (
          <Stack.Screen name="Register" component={RegisterScreen} />
        ) : (
          <Stack.Group>
            <Stack.Screen
              name="Main"
              component={MainTabs}
              options={{ animation: 'fade' }}
            />
            <Stack.Screen name="Job" component={JobScreen} />
            <Stack.Screen name="Chat" component={ChatScreen} />
            <Stack.Screen name="Payout" component={PayoutScreen} />
            <Stack.Screen name="Bank" component={BankScreen} />
            <Stack.Screen name="Vehicle" component={VehicleScreen} />
            <Stack.Screen name="Documents" component={DocumentsScreen} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
