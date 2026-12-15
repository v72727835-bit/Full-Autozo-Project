import { Platform, TextStyle } from 'react-native';

const family = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});
const familyMedium = Platform.select({
  ios: 'System',
  android: 'sans-serif-medium',
  default: 'System',
});

/** Type scale. `display` and `hero` are for the big bold numbers seen in the reference. */
export const typography = {
  hero: {
    fontFamily: family,
    fontSize: 44,
    lineHeight: 48,
    fontWeight: '800',
    letterSpacing: -1.2,
  },
  display: {
    fontFamily: family,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: family,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  h2: {
    fontFamily: family,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: familyMedium,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
  },
  body: { fontFamily: family, fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: {
    fontFamily: familyMedium,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
  small: {
    fontFamily: family,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  smallStrong: {
    fontFamily: familyMedium,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  caption: {
    fontFamily: familyMedium,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
