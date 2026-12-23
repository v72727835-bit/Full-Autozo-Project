import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { RiderState, VehicleType } from './types';

export type Lang = 'en' | 'hi';

/**
 * A registration that is not sent yet. It is kept on the phone, because Android may close the app
 * while the camera is open. Bank details are never kept.
 */
export interface Draft {
  step: number;
  name: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  plate: string;
  baseArea: string;
  city: string;
  pincode: string;
  serviceRadiusKm: number;
  at?: { lat: number; lng: number };
  /** The pincode that belongs to `at`. */
  atPincode?: string;
  /** Document id to the uploaded file. */
  documents: Record<string, { id: string; name: string }>;
}

export const EMPTY_DRAFT: Draft = {
  step: 0,
  name: '',
  vehicleType: 'Bike',
  vehicleModel: '',
  plate: '',
  baseArea: '',
  city: '',
  pincode: '',
  serviceRadiusKm: 10,
  documents: {},
};

interface AppStore {
  /** true once the saved values are read from the phone. */
  hydrated: boolean;
  lang: Lang;
  token: string | null;
  /** The last answer of the server. Kept, so an address opens without internet too. */
  data: RiderState | null;
  /** The last call could not reach the server; screens show what we had. */
  offline: boolean;
  /** Why the first load failed, when there is nothing to show yet. */
  problem: string;
  draft: Draft;
  setLang: (lang: Lang) => void;
  setDraft: (d: Partial<Draft>) => void;
}

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      hydrated: false,
      lang: 'en',
      token: null,
      data: null,
      offline: false,
      problem: '',
      draft: EMPTY_DRAFT,
      setLang: lang => set({ lang }),
      setDraft: d => set({ draft: { ...get().draft, ...d } }),
    }),
    {
      name: 'anshpath-rider',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ lang, token, data, draft }) => ({
        lang,
        token,
        data,
        draft,
      }),
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);
