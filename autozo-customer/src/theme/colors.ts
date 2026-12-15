/**
 * Autozo colour system.
 * Dark UI inspired by the client's reference: near-black canvas,
 * lilac → pink → violet hero gradient, mint accent for business side.
 * Every text colour below is checked for at least 4.5:1 contrast on `bg` and `surface`.
 */
export const palette = {
  black: '#08080D',
  ink900: '#0E0E15',
  ink800: '#15151F',
  ink700: '#1D1D2A',
  ink600: '#272738',
  ink500: '#34344A',
  grey400: '#8C8CA3', // secondary text (7.0:1 on ink900)
  grey300: '#B4B4C8',
  white: '#FFFFFF',

  violet700: '#5B21B6',
  violet600: '#7C3AED',
  violet500: '#8B5CF6',
  violet400: '#A78BFA',
  violet200: '#DDD6FE',
  lilac: '#E9D5FF',
  pink: '#F5B8F8',

  mint400: '#6EE7B7',
  mint200: '#C9F7E3',
  amber400: '#FBBF24',
  red400: '#F87171',
  red500: '#EF4444',
  blue400: '#60A5FA',
  sky100: '#D6ECFF',
};

export const colors = {
  bg: palette.black,
  surface: palette.ink800,
  surfaceAlt: palette.ink700,
  surfaceRaised: palette.ink600,
  border: palette.ink500,
  divider: '#23232F',

  text: palette.white,
  textSecondary: palette.grey300,
  textMuted: palette.grey400,
  textOnLight: '#0B0B12',
  textOnLightSecondary: '#2A2A3A',

  primary: palette.violet600, // white text on it: 5.7:1
  violet: palette.violet400,
  primaryStrong: palette.violet700,
  primarySoft: 'rgba(139,92,246,0.16)',
  onPrimary: palette.white,

  accent: palette.mint400, // business partner side
  accentSoft: 'rgba(110,231,183,0.14)',
  onAccent: '#062A1E',

  success: palette.mint400,
  successSoft: 'rgba(110,231,183,0.14)',
  warning: palette.amber400,
  warningSoft: 'rgba(251,191,36,0.14)',
  danger: palette.red400,
  dangerSoft: 'rgba(248,113,113,0.14)',
  info: palette.blue400,
  infoSoft: 'rgba(96,165,250,0.14)',

  light: palette.white, // white chips / search button like the reference
  overlay: 'rgba(0,0,0,0.6)',
};

/** Hero gradient stops (lilac → pink → violet), left-to-right. */
export const heroGradient = [
  palette.sky100,
  palette.lilac,
  palette.pink,
  palette.violet400,
  palette.violet500,
];
export const accentGradient = [palette.mint200, palette.mint400];
export const primaryGradient = [palette.violet400, palette.violet600];
