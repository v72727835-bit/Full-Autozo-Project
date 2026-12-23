import { Platform, TextStyle } from 'react-native';

/**
 * Anek (Ek Type, OFL) carries English and Hindi in one family.
 * Android loads each cut from assets/fonts by file name, so the weight is in the family name.
 * iOS uses the system font until the files are added to the Xcode target.
 */
const cut = (
  file: string,
  weight: TextStyle['fontWeight'],
): Pick<TextStyle, 'fontFamily' | 'fontWeight'> =>
  Platform.OS === 'ios'
    ? { fontFamily: 'System', fontWeight: weight }
    : { fontFamily: Platform.OS === 'web' ? `${file}, sans-serif` : file };

const regular = cut('Anek-Regular', '400');
const strong = cut('Anek-SemiBold', '600');
const wide = cut('AnekWide-Bold', '700');

/** Headings and figures use the wide cut, reading text the normal one. */
export const typography = {
  hero: { ...wide, fontSize: 42, lineHeight: 50, letterSpacing: -0.6 },
  display: { ...wide, fontSize: 31, lineHeight: 38, letterSpacing: -0.4 },
  h1: { ...wide, fontSize: 26, lineHeight: 33, letterSpacing: -0.3 },
  h2: { ...wide, fontSize: 20, lineHeight: 27, letterSpacing: -0.1 },
  h3: { ...strong, fontSize: 18, lineHeight: 25 },
  body: { ...regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { ...strong, fontSize: 16, lineHeight: 23 },
  small: { ...regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { ...strong, fontSize: 14, lineHeight: 20 },
  caption: { ...strong, fontSize: 12.5, lineHeight: 17 },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
