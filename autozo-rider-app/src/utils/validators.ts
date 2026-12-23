import type { BankForm } from '../services/rider';

export const isValidPhone = (p: string) => /^[6-9]\d{9}$/.test(p);
export const isValidPincode = (p: string) => /^[1-9]\d{5}$/.test(p);
export const digitsOnly = (s: string) => s.replace(/\D/g, '');

/** State, RTO, letters and number, such as UP65 AB 1234, and the BH series such as 22 BH 1234 AA. */
export const isValidPlate = (p: string) => {
  const v = p.replace(/\s+/g, '').toUpperCase();
  return (
    /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(v) ||
    /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(v)
  );
};

export type Errors<K extends string> = Partial<Record<K, string>>;

export function bankErrors(b: BankForm) {
  const e: Errors<'holder' | 'bank' | 'account' | 'ifsc'> = {};
  if (b.holder.trim().length < 3) e.holder = 'Enter the account holder name';
  if (b.bank.trim().length < 2) e.bank = 'Enter the bank name';
  if (!/^\d{9,18}$/.test(b.account))
    e.account = 'Account number has 9 to 18 digits';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc))
    e.ifsc = 'IFSC looks like SBIN0001234';
  return e;
}
