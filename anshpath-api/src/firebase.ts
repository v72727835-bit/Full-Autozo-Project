import type { Fetch } from './gateways';
import { AppError } from './db';

/** The values Firebase shows for a web app. They are not secret: every browser that logs in sees them. */
export interface FirebaseKeys { apiKey: string; authDomain: string; projectId: string; appId: string }

const API = 'https://identitytoolkit.googleapis.com/v1';

async function ask(f: Fetch, url: string, referer: string, init: RequestInit = {}) {
  try {
    // A key that is limited to our website also has to work from the server.
    const r = await f(url, { ...init, headers: { 'Content-Type': 'application/json', Referer: `${referer}/` }, signal: AbortSignal.timeout(12_000) });
    return { ok: r.ok, body: (await r.json().catch(() => ({}))) as any };
  } catch (e) {
    console.error('firebase did not answer', (e as Error).message);
    throw new AppError('Firebase did not answer. Try again in a minute.', 502);
  }
}

/** Asks Firebase about the project, so that a wrong key or a missing website shows up before anyone tries to log in. */
export async function checkFirebase(f: Fetch, k: FirebaseKeys, publicUrl: string) {
  const { ok, body } = await ask(f, `${API}/projects?key=${encodeURIComponent(k.apiKey)}`, publicUrl);
  if (!ok) throw new AppError(/CONFIGURATION_NOT_FOUND/.test(body.error?.message ?? '') ? 'Open Authentication in Firebase and press Get started, then save again.' : 'Firebase did not accept the API key. Copy the values again.');
  const host = new URL(publicUrl).hostname; const allowed: string[] = body.authorizedDomains ?? [];
  if (!allowed.some((d) => host === d || host.endsWith(`.${d}`))) throw new AppError(`Add ${host} in Firebase under Authentication, Settings, Authorized domains. Then save again.`);
}

/** Firebase itself compares the code and says which number it was sent to. */
export async function confirmCode(f: Fetch, apiKey: string, publicUrl: string, session: string, code: string): Promise<string> {
  const { ok, body } = await ask(f, `${API}/accounts:signInWithPhoneNumber?key=${encodeURIComponent(apiKey)}`, publicUrl, { method: 'POST', body: JSON.stringify({ sessionInfo: session, code }) });
  if (ok && body.idToken && typeof body.phoneNumber === 'string') return body.phoneNumber;
  const why = String(body.error?.message ?? '');
  if (/INVALID_CODE|MISSING_CODE/.test(why)) throw new AppError('Wrong OTP. Please check and try again.');
  if (/SESSION_EXPIRED|INVALID_SESSION_INFO/.test(why)) throw new AppError('This OTP has expired. Ask for a new one.');
  if (/TOO_MANY/.test(why)) throw new AppError('Too many tries. Try again after some time.', 429);
  console.error('firebase refused a code', why.slice(0, 200));
  throw new AppError('The OTP could not be checked. Try again in a minute.', 502);
}
