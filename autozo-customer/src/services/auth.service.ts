import { api } from './api/client';

/** Phone login. The code is made, sent and checked by our server. */
export const sendOtp = (phone: string) =>
  api<{ sent: true }>('/customer/auth/otp', { body: { phone } });

export const verifyOtp = (phone: string, code: string) =>
  api<{ token: string; isNew: boolean; name?: string }>(
    '/customer/auth/verify',
    { body: { phone, code } },
  );

/** Closes the login on the server too. Without internet the phone still logs out. */
export const signOut = () =>
  api('/customer/auth/logout', { method: 'POST', body: {} }).catch(() => {});
