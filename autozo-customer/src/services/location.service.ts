import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { GeoLocation } from '../types/models';
import { tNow } from '../i18n';
import { api, ApiError } from './api/client';

async function askPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const res = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: tNow('Allow location'),
      message: tNow(
        'We use your location to show garages, parts and help near you.',
      ),
      buttonPositive: tNow('Allow'),
      buttonNegative: tNow('Not now'),
    },
  );
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

function currentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) =>
    Geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      e =>
        reject(
          new ApiError(
            e.code === 1
              ? 'Location permission denied'
              : 'Could not get your location',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    ),
  );
}

interface Place {
  pincode: string;
  city: string;
  area: string;
  state: string;
  lat: number;
  lng: number;
}

const toLocation = (p: Place, source: GeoLocation['source']): GeoLocation => ({
  latitude: p.lat,
  longitude: p.lng,
  pincode: p.pincode,
  area: p.area,
  city: p.city,
  state: p.state,
  source,
});

export async function detectLocation(): Promise<GeoLocation> {
  if (!(await askPermission()))
    throw new ApiError('Location permission denied');
  const at = await currentPosition();
  const place = await api<Place>(`/public/place?lat=${at.lat}&lng=${at.lng}`);
  return toLocation({ ...place, ...at }, 'gps');
}

/** The point of a pincode is its middle, so it can be a few km off. GPS is exact. */
export const lookupPincode = async (pincode: string) =>
  toLocation(await api<Place>(`/public/place?pincode=${pincode}`), 'manual');
