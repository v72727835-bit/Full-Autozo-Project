import { ENV } from '../config/env';
import { UserProfile } from '../types/models';
import { ApiError, delay } from './api/client';

/**
 * Phone OTP login.
 * - USE_FIREBASE_OTP = true  → Firebase phone auth (needs google-services.json + SHA keys in Firebase).
 * - USE_FIREBASE_OTP = false → demo mode, OTP is ENV.DEMO_OTP.
 * After Firebase verifies, the Firebase ID token is what the backend should exchange for an Autozo session.
 */
type Confirmation = { confirm: (code: string) => Promise<unknown> };
let confirmation: Confirmation | null = null;

export async function sendOtp(phone: string): Promise<void> {
  if (ENV.USE_FIREBASE_OTP) {
    // Loaded lazily so the app still runs when Firebase is not configured yet.
    const {
      getAuth,
      signInWithPhoneNumber,
    } = require('@react-native-firebase/auth');
    confirmation = await signInWithPhoneNumber(getAuth(), `+91${phone}`);
    return;
  }
  await delay(700);
}

export async function verifyOtp(
  phone: string,
  code: string,
): Promise<{ user: UserProfile; token: string; isNew: boolean }> {
  if (ENV.USE_FIREBASE_OTP) {
    if (!confirmation) throw new ApiError('Please request a new OTP');
    try {
      await confirmation.confirm(code);
    } catch {
      throw new ApiError('Wrong OTP. Please check and try again.');
    }
    const { getAuth } = require('@react-native-firebase/auth');
    const idToken: string = await getAuth().currentUser.getIdToken();
    // TODO(backend): POST /auth/phone { firebaseIdToken } → { user, accessToken }
    return {
      user: { id: `u_${phone}`, phone, name: '' },
      token: idToken,
      isNew: true,
    };
  }
  await delay(800);
  if (code !== ENV.DEMO_OTP)
    throw new ApiError('Wrong OTP. Please check and try again.');
  return {
    user: { id: `u_${phone}`, phone, name: '' },
    token: 'demo-token',
    isNew: true,
  };
}

export async function signOut() {
  if (ENV.USE_FIREBASE_OTP) {
    try {
      const {
        getAuth,
        signOut: fbSignOut,
      } = require('@react-native-firebase/auth');
      await fbSignOut(getAuth());
    } catch {}
  }
  confirmation = null;
}
