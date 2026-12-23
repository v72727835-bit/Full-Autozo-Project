import { useEffect } from 'react';
import {
  otpSession,
  phoneCheck,
} from '../../../anshpath-panels/ui/phone-check';
import { setPhoneCheck } from '../services/phoneCheck';

/** On the website the OTP page opens in the same small window as in the other panels. */
export function PhoneCheck() {
  useEffect(() => {
    setPhoneCheck(async (url, phone) => {
      await phoneCheck({ check: url }, phone);
      return otpSession()!;
    });
  }, []);
  return null;
}
