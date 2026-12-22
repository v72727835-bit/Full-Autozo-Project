import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';
import { colors, typography, TypographyVariant } from '../theme';
import { translatePadded, useLang } from '../i18n';

type Props = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  /** Set false for user or partner content that must never be translated (names, chat, part numbers). */
  translate?: boolean;
};

/** All app text goes through here, so plain English strings switch to Hindi automatically. */
export function AppText({
  variant = 'body',
  color = colors.text,
  align,
  style,
  translate = true,
  children,
  ...rest
}: Props) {
  const lang = useLang();
  const content =
    translate && lang !== 'en'
      ? React.Children.map(children, c =>
          typeof c === 'string' ? translatePadded(c, lang) : c,
        )
      : children;
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[typography[variant], { color, textAlign: align }, style]}
    >
      {content}
    </Text>
  );
}
