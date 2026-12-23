import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { create } from 'zustand';
import { ENV } from '../config/env';
import Duty from '../native/NativeDuty';
import { useStore } from '../store';
import type { Place, Point } from '../types';
import { get } from './api';
import { isActive } from './rider';

const { PERMISSIONS, RESULTS } = PermissionsAndroid;

/** Asks for the exact location. A rough one is enough to go on, so it counts as yes too. */
export async function askLocation(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const got = await PermissionsAndroid.requestMultiple([
    PERMISSIONS.ACCESS_FINE_LOCATION,
    PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]);
  return Object.values(got).includes(RESULTS.GRANTED);
}

/** Without this new jobs still show inside the app, so a no does not stop the rider. */
export async function askNotifications() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33)
    await PermissionsAndroid.request(PERMISSIONS.POST_NOTIFICATIONS);
}

export const placeByPincode = (pincode: string) =>
  get<Place>(`/public/place?pincode=${pincode}`);

/** The place where the phone is now. Undefined when GPS is off or not allowed. */
export async function placeFromGps(): Promise<Place | undefined> {
  if (!(await askLocation())) return undefined;
  const at = await new Promise<Point | undefined>(resolve =>
    Geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(undefined),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    ),
  );
  if (!at) return undefined;
  try {
    const p = await get<Place>(`/public/place?lat=${at.lat}&lng=${at.lng}`);
    return { ...p, ...at };
  } catch {
    return undefined;
  }
}

/* ---------------- sharing the location while on duty ---------------- */

export type Sharing = 'off' | 'waiting' | 'on' | 'blocked';

export const useSharing = create<{ state: Sharing; at?: Point }>(() => ({
  state: 'off',
}));

async function look() {
  if (!Duty) return;
  const s = await Duty.status();
  useSharing.setState({
    state: s.state as Sharing,
    at: s.lat ? { lat: s.lat, lng: s.lng } : undefined,
  });
}

/**
 * Runs the phone's own service (DutyService.kt) while the rider is online or on a job. It goes on
 * with the screen off. Android starts it only while the app is open, so it is asked again each time.
 */
export function useDuty() {
  const ready = useStore(s => s.hydrated);
  const token = useStore(s => s.token);
  const lang = useStore(s => s.lang);
  const on = useStore(
    ({ data }) =>
      data?.rider?.verification === 'Verified' &&
      (data.rider.online || data.jobs.some(isActive)),
  );
  const [open, setOpen] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const phone = AppState.addEventListener('change', s =>
      setOpen(s === 'active'),
    );
    return () => phone.remove();
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    if (!on || !token) {
      Duty?.stop();
      useSharing.setState({ state: 'off', at: undefined });
      return undefined;
    }
    if (!open) return undefined;
    const tick = async () => {
      await look();
      // Also picks up a permission that was just given in the phone settings.
      if (useSharing.getState().state === 'off')
        Duty?.start(ENV.API_BASE_URL, token, lang);
    };
    Duty?.start(ENV.API_BASE_URL, token, lang);
    look();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [ready, on, open, token, lang]);
}
