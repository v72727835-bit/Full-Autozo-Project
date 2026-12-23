import { api } from './api/client';
import { phoneCheck } from './phoneCheck';

/** What Firebase gave for the last OTP. The server needs it together with the code. */
let session: string | undefined;

/** Firebase sends the code. Test numbers have a fixed one, so there is nothing to open. */
export async function sendOtp(phone: string) {
  session = undefined;
  const r = await api<{ sent: boolean; check?: string }>('/customer/auth/otp', {
    body: { phone },
  });
  if (r.check) session = await phoneCheck(r.check, phone);
}

export const verifyOtp = (phone: string, code: string) =>
  api<{ token: string; isNew: boolean; name?: string }>(
    '/customer/auth/verify',
    { body: { phone, code, session } },
  );

/** Closes the login on the server too. Without internet the phone still logs out. */
export const signOut = () =>
  api('/customer/auth/logout', { method: 'POST', body: {} }).catch(() => {});
