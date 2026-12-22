import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Address,
  GeoLocation,
  SavedVehicle,
  UserProfile,
  Vehicle,
} from '../types/models';
import { setAuthToken } from '../services/api/client';

interface AppState {
  hydrated: boolean;
  user: UserProfile | null;
  token: string | null;
  location: GeoLocation | null;
  vehicles: SavedVehicle[];
  addresses: Address[];
  settings: { language: 'English' | 'हिन्दी' };
  /** Whose vehicles and addresses are on this phone, so a new person starts clean. */
  owner: string | null;

  signIn: (user: UserProfile, token: string) => void;
  updateProfile: (p: Partial<UserProfile>) => void;
  restoreVehicles: (v: Vehicle[]) => void;
  setLocation: (l: GeoLocation) => void;
  saveVehicle: (v: Vehicle, makeDefault?: boolean) => void;
  removeVehicle: (id: string) => void;
  setDefaultVehicle: (id: string) => void;
  addAddress: (a: Address) => void;
  removeAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  updateSettings: (s: Partial<AppState['settings']>) => void;
  signOut: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      user: null,
      token: null,
      location: null,
      vehicles: [],
      addresses: [],
      settings: { language: 'English' },
      owner: null,

      signIn: (user, token) => {
        setAuthToken(token);
        set({
          user,
          token,
          ...(get().owner === user.phone
            ? {}
            : { owner: user.phone, vehicles: [], addresses: [] }),
        });
      },
      restoreVehicles: list =>
        set({
          vehicles: list
            .filter(v => v.id)
            .map((v, i) => ({ ...v, isDefault: i === 0 })),
        }),
      updateProfile: p =>
        set({ user: get().user ? { ...get().user!, ...p } : null }),
      setLocation: location => set({ location }),
      saveVehicle: (v, makeDefault) => {
        const exists = get().vehicles.some(x => x.id === v.id);
        const first = get().vehicles.length === 0;
        const list = exists ? get().vehicles : [...get().vehicles, { ...v }];
        set({
          vehicles: list.map(x => ({
            ...x,
            isDefault: makeDefault || first ? x.id === v.id : x.isDefault,
          })),
        });
      },
      removeVehicle: id => {
        const rest = get().vehicles.filter(v => v.id !== id);
        if (rest.length && !rest.some(v => v.isDefault))
          rest[0] = { ...rest[0], isDefault: true };
        set({ vehicles: rest });
      },
      setDefaultVehicle: id =>
        set({
          vehicles: get().vehicles.map(v => ({ ...v, isDefault: v.id === id })),
        }),
      addAddress: a =>
        set({
          addresses: [
            ...get().addresses.map(x =>
              a.isDefault ? { ...x, isDefault: false } : x,
            ),
            { ...a, isDefault: a.isDefault || get().addresses.length === 0 },
          ],
        }),
      removeAddress: id =>
        set({ addresses: get().addresses.filter(a => a.id !== id) }),
      setDefaultAddress: id =>
        set({
          addresses: get().addresses.map(a => ({
            ...a,
            isDefault: a.id === id,
          })),
        }),
      updateSettings: s => set({ settings: { ...get().settings, ...s } }),
      signOut: () => {
        setAuthToken(null);
        set({ user: null, token: null, location: null });
      },
    }),
    {
      name: 'autozo-customer',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hydrated: _hydrated, ...rest }) => rest,
      onRehydrateStorage: () => state => {
        if (state?.token) setAuthToken(state.token);
        useAppStore.setState({ hydrated: true });
      },
    },
  ),
);

export const useDefaultVehicle = () =>
  useAppStore(s => s.vehicles.find(v => v.isDefault) ?? s.vehicles[0] ?? null);
export const useDefaultAddress = () =>
  useAppStore(
    s => s.addresses.find(a => a.isDefault) ?? s.addresses[0] ?? null,
  );
