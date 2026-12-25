import { NavigatorScreenParams } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  CatalogItem,
  CategoryId,
  DocumentCategory,
  Quote,
  SearchMode,
  Vehicle,
} from '../types/models';

export type TabParamList = {
  Home: undefined;
  Garage: undefined;
  Orders: undefined;
  Alerts: undefined;
  Account: undefined;
};

export type RootStackParamList = {
  // Onboarding
  Welcome: undefined;
  PhoneLogin: undefined;
  VerifyOtp: { phone: string };
  YourName: undefined;
  /** First-time location step (own route name, so it is not kept when the signed-in screens mount). */
  SetupLocation: undefined;
  /** Change location later from Home / Account. */
  LocationSetup: { mode: 'change' } | undefined;
  // Split screen from the meeting: Customer half / Business Partner half
  Gateway: undefined;
  BusinessPartner: undefined;
  // Customer app
  Main: NavigatorScreenParams<TabParamList>;
  VehicleSearch: { mode?: SearchMode; plate?: string } | undefined;
  VehicleDetail: { vehicle: Vehicle };
  /** `speak` starts voice search as the page opens. */
  PartSearch: { query?: string; speak?: boolean } | undefined;
  Category: { categoryId: CategoryId; vehicle?: Vehicle };
  CreateInquiry: {
    categoryId: CategoryId;
    vehicle?: Vehicle;
    items?: CatalogItem[];
    note?: string;
  };
  Roadside: undefined;
  DocumentService: {
    categoryId: DocumentCategory;
  };
  Quotes: { inquiryId: string };
  Checkout: { quote: Quote; categoryId: CategoryId };
  Payment: { orderId: string };
  PaymentSuccess: { orderId: string };
  OrderTracking: { orderId: string };
  /** Without a booking this is the chat with our support team. */
  Chat: { orderId?: string; title: string };
  Invoice: { orderId: string };
  Rate: { orderId: string };
  RaiseComplaint: { orderId?: string } | undefined;
  Complaints: undefined;
  ComplaintDetail: { complaintId: string };
  Addresses: { pick?: boolean } | undefined;
  AddAddress: undefined;
  EditProfile: undefined;
  Settings: undefined;
  Help: undefined;
};

export type ScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;
