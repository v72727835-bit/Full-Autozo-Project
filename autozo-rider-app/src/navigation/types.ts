import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type JobsTab = 'new' | 'active' | 'done' | 'failed';

export type TabParamList = {
  Home: undefined;
  Jobs: { tab?: JobsTab } | undefined;
  Earnings: undefined;
  Messages: { tab?: 'alerts' | 'chats' } | undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  VerifyOtp: { phone: string };
  Register: undefined;
  Main: NavigatorScreenParams<TabParamList> | undefined;
  Job: { id: string };
  Chat: { id: string };
  Payout: { id: string };
  Bank: undefined;
  Vehicle: undefined;
  Documents: undefined;
};

export type ScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
