import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
  Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { RootStackParamList } from './types';
import { useAppStore } from '../store/useAppStore';
import { FormPane, LoadingState, OfflineBar } from '../components';
import { startSession } from '../services/session';
import { useWide } from '../utils/useWide';
import { LoginSide } from './LoginSide';
import { TopBar } from './TopBar';
import { useWebAddress } from './webAddress';
import { MainTabs } from './MainTabs';
import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { PhoneLoginScreen } from '../screens/auth/PhoneLoginScreen';
import { VerifyOtpScreen } from '../screens/auth/VerifyOtpScreen';
import { YourNameScreen } from '../screens/auth/YourNameScreen';
import { LocationSetupScreen } from '../screens/auth/LocationSetupScreen';
import { GatewayScreen } from '../screens/gateway/GatewayScreen';
import { BusinessPartnerScreen } from '../screens/gateway/BusinessPartnerScreen';
import { VehicleSearchScreen } from '../screens/vehicle/VehicleSearchScreen';
import { VehicleDetailScreen } from '../screens/vehicle/VehicleDetailScreen';
import { PartSearchScreen } from '../screens/vehicle/PartSearchScreen';
import { CategoryScreen } from '../screens/vehicle/CategoryScreen';
import { CreateInquiryScreen } from '../screens/inquiry/CreateInquiryScreen';
import { QuotesScreen } from '../screens/inquiry/QuotesScreen';
import { RoadsideScreen } from '../screens/services/RoadsideScreen';
import { DocumentServiceScreen } from '../screens/services/DocumentServiceScreen';
import { CheckoutScreen } from '../screens/order/CheckoutScreen';
import { PaymentScreen } from '../screens/order/PaymentScreen';
import { PaymentSuccessScreen } from '../screens/order/PaymentSuccessScreen';
import { OrderTrackingScreen } from '../screens/order/OrderTrackingScreen';
import { ChatScreen } from '../screens/order/ChatScreen';
import { InvoiceScreen } from '../screens/order/InvoiceScreen';
import { RateScreen } from '../screens/order/RateScreen';
import { RaiseComplaintScreen } from '../screens/complaint/RaiseComplaintScreen';
import { ComplaintsScreen } from '../screens/complaint/ComplaintsScreen';
import { ComplaintDetailScreen } from '../screens/complaint/ComplaintDetailScreen';
import { AddressesScreen } from '../screens/account/AddressesScreen';
import { AddAddressScreen } from '../screens/account/AddAddressScreen';
import { EditProfileScreen } from '../screens/account/EditProfileScreen';
import { SettingsScreen } from '../screens/account/SettingsScreen';
import { HelpScreen } from '../screens/account/HelpScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.surface,
    text: colors.text,
    border: colors.divider,
    notification: colors.primary,
  },
};

/**
 * Client flow: App opens → mobile number, OTP, name, GPS or pincode, split screen (Business | Customer), customer app.
 * Which group is mounted depends on login and location state, so back never returns to login.
 */
export function RootNavigator() {
  const hydrated = useAppStore(s => s.hydrated);
  const user = useAppStore(s => s.user);
  const location = useAppStore(s => s.location);

  const wide = useWide();
  const { remember, ...address } = useWebAddress();
  const nav = useNavigationContainerRef<RootStackParamList>();
  const [current, setCurrent] = useState<string>();
  const showPage = () => setCurrent(nav.getCurrentRoute()?.name);
  const inside = !!user?.name && !!location;

  useEffect(() => (hydrated ? startSession() : undefined), [hydrated]);

  if (!hydrated) return <LoadingState label="" />;

  return (
    <NavigationContainer
      ref={nav}
      theme={navTheme}
      {...address}
      onReady={showPage}
      onStateChange={s => {
        showPage();
        remember?.(s);
      }}
    >
      {wide && inside ? <TopBar nav={nav} current={current} /> : null}
      <View style={styles.page}>
        {wide && !inside ? <LoginSide /> : null}
        <View style={styles.flex}>
          <FormPane.Provider value={wide && !inside}>
            <Stack.Navigator
              initialRouteName={wide && !user ? 'PhoneLogin' : undefined}
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: colors.bg },
              }}
            >
              {!user ? (
                <Stack.Group>
                  <Stack.Screen name="Welcome" component={WelcomeScreen} />
                  <Stack.Screen
                    name="PhoneLogin"
                    component={PhoneLoginScreen}
                  />
                  <Stack.Screen name="VerifyOtp" component={VerifyOtpScreen} />
                </Stack.Group>
              ) : !user.name ? (
                <Stack.Screen name="YourName" component={YourNameScreen} />
              ) : !location ? (
                <Stack.Screen
                  name="SetupLocation"
                  component={LocationSetupScreen}
                />
              ) : (
                <Stack.Group>
                  <Stack.Screen
                    name="Gateway"
                    component={GatewayScreen}
                    options={{ animation: 'fade' }}
                  />
                  <Stack.Screen
                    name="BusinessPartner"
                    component={BusinessPartnerScreen}
                  />
                  <Stack.Screen
                    name="Main"
                    component={MainTabs}
                    options={{ animation: 'fade' }}
                  />
                  <Stack.Screen
                    name="LocationSetup"
                    component={LocationSetupScreen}
                  />
                  <Stack.Screen
                    name="VehicleSearch"
                    component={VehicleSearchScreen}
                  />
                  <Stack.Screen
                    name="VehicleDetail"
                    component={VehicleDetailScreen}
                  />
                  <Stack.Screen
                    name="PartSearch"
                    component={PartSearchScreen}
                  />
                  <Stack.Screen name="Category" component={CategoryScreen} />
                  <Stack.Screen
                    name="CreateInquiry"
                    component={CreateInquiryScreen}
                  />
                  <Stack.Screen name="Quotes" component={QuotesScreen} />
                  <Stack.Screen name="Roadside" component={RoadsideScreen} />
                  <Stack.Screen
                    name="DocumentService"
                    component={DocumentServiceScreen}
                  />
                  <Stack.Screen name="Checkout" component={CheckoutScreen} />
                  <Stack.Screen name="Payment" component={PaymentScreen} />
                  <Stack.Screen
                    name="PaymentSuccess"
                    component={PaymentSuccessScreen}
                    options={{ gestureEnabled: false, animation: 'fade' }}
                  />
                  <Stack.Screen
                    name="OrderTracking"
                    component={OrderTrackingScreen}
                  />
                  <Stack.Screen name="Chat" component={ChatScreen} />
                  <Stack.Screen name="Invoice" component={InvoiceScreen} />
                  <Stack.Screen
                    name="Rate"
                    component={RateScreen}
                    options={{ presentation: 'modal' }}
                  />
                  <Stack.Screen
                    name="RaiseComplaint"
                    component={RaiseComplaintScreen}
                  />
                  <Stack.Screen
                    name="Complaints"
                    component={ComplaintsScreen}
                  />
                  <Stack.Screen
                    name="ComplaintDetail"
                    component={ComplaintDetailScreen}
                  />
                  <Stack.Screen name="Addresses" component={AddressesScreen} />
                  <Stack.Screen
                    name="AddAddress"
                    component={AddAddressScreen}
                  />
                  <Stack.Screen
                    name="EditProfile"
                    component={EditProfileScreen}
                  />
                  <Stack.Screen name="Settings" component={SettingsScreen} />
                  <Stack.Screen name="Help" component={HelpScreen} />
                </Stack.Group>
              )}
            </Stack.Navigator>
          </FormPane.Provider>
        </View>
      </View>
      <OfflineBar />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row' },
  flex: { flex: 1 },
});
