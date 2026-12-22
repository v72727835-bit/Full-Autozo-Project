/** Where the app gets its data. Nothing secret belongs in this file: it ships inside the app. */
const ORIGIN = 'https://anshpath.com';

export const ENV = {
  /** Files such as proof photos come as paths under this address. */
  ORIGIN,
  API_BASE_URL: `${ORIGIN}/api`,
  PARTNER_URL: 'https://partner.anshpath.com',
  /** Street map pictures. Change this one line to use another map provider. */
  MAP_TILES: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
};
