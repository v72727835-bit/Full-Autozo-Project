export const isValidPhone = (p: string) => /^[6-9]\d{9}$/.test(p);
export const isValidPincode = (p: string) => /^[1-9]\d{5}$/.test(p);
/** Indian registration: state(2) + RTO(1-2 digits) + series(0-3 letters) + number(1-4 digits), also BH series. */
export const isValidPlate = (p: string) => {
  const v = p.replace(/\s+/g, '').toUpperCase();
  return (
    /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(v) ||
    /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(v)
  );
};
/** VIN is 17 chars without I, O, Q. Some older Indian chassis numbers are shorter, so 11–17 is accepted. */
export const isValidVin = (v: string) =>
  /^[A-HJ-NPR-Z0-9]{11,17}$/.test(v.trim().toUpperCase());
export const cleanPlate = (p: string) =>
  p.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
