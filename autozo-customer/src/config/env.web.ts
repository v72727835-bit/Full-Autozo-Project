/** The website is served from the same address as its server (nginx sends /api there). */
const ORIGIN = window.location.origin;

export const ENV = {
  ORIGIN,
  API_BASE_URL: `${ORIGIN}/api`,
  PARTNER_URL: 'https://partner.anshpath.com',
  MAP_TILES: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
};
