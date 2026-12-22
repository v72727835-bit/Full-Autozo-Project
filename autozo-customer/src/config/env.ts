/**
 * App configuration. Keys are placeholders on purpose: never commit real secrets.
 * Fill them in a local, git-ignored file or CI secrets before a release build.
 */
export const ENV = {
  /** Existing Autozo backend. New endpoints for the super-app will live under the same base. */
  API_BASE_URL: 'https://app-api.autozo.org/api/v1',
  /** true = every service answers from src/mocks so all screens work without a backend. */
  USE_MOCK_API: true,
  /** true = real Firebase phone OTP (needs android/app/google-services.json). false = demo OTP 123456. */
  USE_FIREBASE_OTP: false,
  /** Google Geocoding API key used to turn GPS into pincode / area. Empty = mock reverse geocode. */
  GOOGLE_MAPS_API_KEY: '',
  /** Demo OTP used while USE_FIREBASE_OTP is false. */
  DEMO_OTP: '123456',
  SUPPORT_PHONE: '+91 00000 00000',
};
