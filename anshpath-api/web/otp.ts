import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { initializeAuth, inMemoryPersistence, PhoneAuthProvider, RecaptchaVerifier } from 'firebase/auth';

/**
 * Runs inside /api/otp/frame. Firebase checks here that a person is asking, then sends the SMS.
 * The panel or app that opened the page gets back a session id. It is worth nothing without the code from the SMS.
 */
const box = document.getElementById('firebase')!;
const say = (text: string) => { document.getElementById('say')!.textContent = text; };
const app = (window as unknown as { ReactNativeWebView?: { postMessage(s: string): void } }).ReactNativeWebView;

function answer(a: { session?: string; error?: string }) {
  const msg = { from: 'anshpath-otp', ...a };
  // The Content-Security-Policy header decides which sites can be the parent.
  if (app) app.postMessage(JSON.stringify(msg)); else window.parent.postMessage(msg, '*');
}

const WORDS: Record<string, string> = {
  'auth/invalid-phone-number': 'Check the mobile number and try again.',
  'auth/too-many-requests': 'Too many OTPs for this number. Try again after some time.',
  'auth/quota-exceeded': 'No more OTPs can be sent today. Please contact support.',
  'auth/network-request-failed': 'No internet. Check your connection and try again.',
  'auth/captcha-check-failed': 'The robot check did not pass. Try again.',
  'auth/billing-not-enabled': 'OTP is not ready: the Firebase project needs the Blaze plan.',
  'auth/operation-not-allowed': 'OTP is not ready: turn on Phone sign-in and allow India under SMS region policy in Firebase.',
  'auth/unauthorized-domain': 'OTP is not ready: add this website under Authorized domains in Firebase.',
  'auth/invalid-app-credential': 'OTP is not ready: check Authorized domains in Firebase, then try again.',
};
const wordsFor = (e: unknown) => {
  const code = (e as { code?: string }).code ?? ''; const text = String((e as Error).message);
  if (text.includes('BILLING_NOT_ENABLED')) return WORDS['auth/billing-not-enabled'];
  if (text.includes('Hostname match not found')) return WORDS['auth/unauthorized-domain'];
  return WORDS[code] ?? `The OTP could not be sent. Try again in a minute.${code ? ` (${code})` : ''}`;
};

async function start() {
  const phone = new URLSearchParams(location.hash.slice(1)).get('phone') ?? '';
  if (!app && window.parent === window) return say('Open the login page to get an OTP.');
  if (!/^[6-9]\d{9}$/.test(phone)) return answer({ error: WORDS['auth/invalid-phone-number'] });
  try {
    const auth = initializeAuth(initializeApp(JSON.parse(box.textContent!) as FirebaseOptions), { persistence: inMemoryPersistence });
    auth.useDeviceLanguage();
    const check = new RecaptchaVerifier(auth, 'check', { size: 'invisible' });
    answer({ session: await new PhoneAuthProvider(auth).verifyPhoneNumber(`+91${phone}`, check) });
  } catch (e) {
    console.error(e);
    answer({ error: wordsFor(e) });
  }
}
void start();
