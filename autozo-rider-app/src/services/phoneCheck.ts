import { ENV } from '../config/env';

/** Opens the OTP page and gives back Firebase's session. The PhoneCheck component fills this in. */
let open: (url: string, phone: string) => Promise<string> = () =>
  Promise.reject(new Error('Could not send OTP. Please try again.'));

export const setPhoneCheck = (fn: typeof open) => {
  open = fn;
};
export const phoneCheck = (url: string, phone: string) => open(url, phone);

/**
 * True for a message from our own site. Android names only the site it came from
 * (https://anshpath.com, no slash at the end), an older WebView or an iPhone the whole address.
 */
export const isOurs = (url: string) =>
  url === ENV.ORIGIN || url.startsWith(`${ENV.ORIGIN}/`);
