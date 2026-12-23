/** Opens the OTP page and gives back Firebase's session. The PhoneCheck component fills this in. */
let open: (url: string, phone: string) => Promise<string> = () =>
  Promise.reject(new Error('Could not send OTP. Please try again.'));

export const setPhoneCheck = (fn: typeof open) => {
  open = fn;
};
export const phoneCheck = (url: string, phone: string) => open(url, phone);
