import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { ENV } from '../config/env';
import { GeoLocation } from '../types/models';
import { ApiError, delay } from './api/client';

async function askPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const res = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: 'Allow location',
      message:
        'Autozo uses your location to show garages, parts and help near you.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    },
  );
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

function currentPosition(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) =>
    Geolocation.getCurrentPosition(
      p =>
        resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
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

/** Google Geocoding → pincode, area, city, state. */
async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<Omit<GeoLocation, 'source'>> {
  if (!ENV.GOOGLE_MAPS_API_KEY) {
    await delay(500);
    return {
      latitude,
      longitude,
      pincode: '411001',
      area: 'Camp',
      city: 'Pune',
      state: 'Maharashtra',
    };
  }
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${ENV.GOOGLE_MAPS_API_KEY}`;
  const json = await (await fetch(url)).json();
  const comps: { long_name: string; types: string[] }[] =
    json?.results?.[0]?.address_components ?? [];
  const get = (t: string) =>
    comps.find(c => c.types.includes(t))?.long_name ?? '';
  return {
    latitude,
    longitude,
    pincode: get('postal_code'),
    area:
      get('sublocality_level_1') || get('sublocality') || get('neighborhood'),
    city: get('locality') || get('administrative_area_level_2'),
    state: get('administrative_area_level_1'),
  };
}

export async function detectLocation(): Promise<GeoLocation> {
  const ok = await askPermission();
  if (!ok) throw new ApiError('Location permission denied');
  const { latitude, longitude } = await currentPosition();
  const place = await reverseGeocode(latitude, longitude);
  return { ...place, source: 'gps' };
}

/** Manual pincode entry. Real lookup: Google Geocoding (address=pincode) or India Post API. */
export async function lookupPincode(pincode: string): Promise<GeoLocation> {
  await delay(500);
  const known: Record<string, [string, string, string]> = {
    '411001': ['Camp', 'Pune', 'Maharashtra'],
    '400001': ['Fort', 'Mumbai', 'Maharashtra'],
    '110001': ['Connaught Place', 'New Delhi', 'Delhi'],
    '231216': ['Robertsganj', 'Sonbhadra', 'Uttar Pradesh'],
    '560001': ['MG Road', 'Bengaluru', 'Karnataka'],
  };
  const [area, city, state] = known[pincode] ?? [
    'Your area',
    'Your city',
    'India',
  ];
  return {
    latitude: 0,
    longitude: 0,
    pincode,
    area,
    city,
    state,
    source: 'manual',
  };
}
