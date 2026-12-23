import { useMemo } from 'react';
import {
  getPathFromState,
  getStateFromPath,
  LinkingOptions,
  NavigationState,
  PartialState,
  PathConfigMap,
  Route,
} from '@react-navigation/native';
import { RootStackParamList } from './types';
import { tNow } from '../i18n';
import { categoryById } from '../data/catalog';
import { isCategory } from '../services/live';

type State = PartialState<NavigationState> | NavigationState;

const screens: PathConfigMap<RootStackParamList> = {
  Gateway: '',
  Welcome: 'welcome',
  PhoneLogin: 'login',
  VerifyOtp: 'login/code',
  YourName: 'login/name',
  SetupLocation: 'login/location',
  LocationSetup: 'location',
  BusinessPartner: 'business',
  Main: {
    screens: {
      Home: 'home',
      Garage: 'vehicles',
      Orders: 'bookings',
      Alerts: 'alerts',
      Account: 'account',
    },
  },
  VehicleSearch: 'find-vehicle',
  VehicleDetail: 'vehicle',
  PartSearch: 'search',
  Category: 'service/:categoryId',
  CreateInquiry: 'new-request/:categoryId',
  Roadside: 'roadside',
  DocumentService: 'documents/:categoryId',
  Quotes: 'requests/:inquiryId',
  Checkout: 'checkout',
  Payment: 'bookings/:orderId/pay',
  PaymentSuccess: 'bookings/:orderId/done',
  OrderTracking: 'bookings/:orderId',
  Chat: 'chat',
  Invoice: 'bookings/:orderId/invoice',
  Rate: 'bookings/:orderId/rate',
  RaiseComplaint: 'complaints/new',
  Complaints: 'complaints',
  ComplaintDetail: 'complaints/:complaintId',
  Addresses: 'addresses',
  AddAddress: 'addresses/new',
  EditProfile: 'profile',
  Settings: 'settings',
  Help: 'help',
};

const TITLES: Record<string, string> = {
  Welcome: 'Welcome',
  PhoneLogin: 'Log in',
  VerifyOtp: 'Log in',
  YourName: 'Your name',
  SetupLocation: 'Your location',
  LocationSetup: 'Your location',
  BusinessPartner: 'Business Partner',
  Home: 'Home',
  Garage: 'My vehicles',
  Orders: 'Bookings',
  Alerts: 'Notifications',
  Account: 'Account',
  VehicleSearch: 'Find your vehicle',
  VehicleDetail: 'Parts and services',
  PartSearch: 'Search',
  CreateInquiry: 'New request',
  Roadside: 'Roadside help',
  Quotes: 'Quotes',
  Checkout: 'Confirm booking',
  Payment: 'Payment',
  PaymentSuccess: 'Booking',
  OrderTracking: 'Booking',
  Chat: 'Chat',
  Invoice: 'Invoice',
  Rate: 'Rate your experience',
  RaiseComplaint: 'Report a problem',
  Complaints: 'My complaints',
  ComplaintDetail: 'Complaint',
  Addresses: 'Saved addresses',
  AddAddress: 'Add address',
  EditProfile: 'Profile',
  Settings: 'Settings',
  Help: 'Help & support',
};

/** These need more than fits in an address (a vehicle, a quote, a sent OTP), so a bare link cannot open them. */
const NEEDS_MORE = ['VehicleDetail', 'Checkout', 'VerifyOtp', 'Chat'];
const NO_HOME_BELOW = [
  'Gateway',
  'Main',
  'Welcome',
  'PhoneLogin',
  'YourName',
  'SetupLocation',
];

const last = (s: State) => s.routes[s.index ?? s.routes.length - 1];

/** Only short facts go into the address: no phone number and no whole objects. */
function clean(s: State): NavigationState {
  const routes = s.routes.map(r => {
    const params = Object.entries(r.params ?? {}).filter(
      ([k, v]) => typeof v !== 'object' && k !== 'phone' && k !== 'screen',
    );
    return {
      ...r,
      params: params.length ? Object.fromEntries(params) : undefined,
      state: r.state && clean(r.state),
    };
  });
  return { ...s, routes } as NavigationState;
}

/** A page opened by its address gets Home below it, so "back" works. */
export function stateFor(path: string): PartialState<NavigationState> {
  const home = { routes: [{ name: 'Main' }] };
  const s = getStateFromPath<RootStackParamList>(path, { screens });
  if (!s) return home;
  const top = last(s);
  const id = (top.params as { categoryId?: string } | undefined)?.categoryId;
  if (NEEDS_MORE.includes(top.name) || (id && !isCategory(id))) return home;
  if (NO_HOME_BELOW.includes(top.name)) return s;
  return {
    index: 1,
    routes: [
      { name: 'Main' },
      { name: top.name, params: top.params, path: top.path },
    ],
  };
}

/* A reload of the same page brings everything back, also what is not in the address. */
const KEY = 'anshpath-page';
const here = () => window.location.pathname + window.location.search;

function saved(): NavigationState | undefined {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (s?.path === here() && last(s.state).name !== 'VerifyOtp')
      return s.state;
  } catch {}
  return undefined;
}
function remember(state: NavigationState | undefined) {
  if (!state) return;
  // The address changes a moment after the state.
  setTimeout(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ path: here(), state }));
    } catch {}
  }, 100);
}

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [window.location.origin],
  config: { screens },
  getStateFromPath: stateFor,
  getPathFromState: s =>
    getPathFromState<RootStackParamList>(clean(s), { screens }),
};

const documentTitle = {
  formatter: (_o: unknown, route: Route<string> | undefined) => {
    const id = (route?.params as { categoryId?: string } | undefined)
      ?.categoryId;
    const name =
      TITLES[route?.name ?? ''] ??
      (isCategory(id) ? categoryById(id).name : '');
    return name ? `${tNow(name)} | änshpäth` : 'änshpäth';
  },
};

export function useWebAddress() {
  const initialState = useMemo(saved, []);
  return { linking, initialState, documentTitle, remember };
}
