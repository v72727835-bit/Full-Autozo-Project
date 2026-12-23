/** Where the app gets its data. Nothing secret belongs in this file: it ships inside the app. */
const ORIGIN = 'https://anshpath.com';

export const ENV = {
  ORIGIN,
  API_BASE_URL: `${ORIGIN}/api`,
  /** Street map pictures. Change this one line to use another map provider. */
  MAP_TILES: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
};
