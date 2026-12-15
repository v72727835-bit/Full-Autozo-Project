import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';
import { colors, typography, TypographyVariant } from '../theme';

type Props = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
};

export function AppText({
  variant = 'body',
  color = colors.text,
  align,
  style,
  ...rest
}: Props) {
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[typography[variant], { color, textAlign: align }, style]}
    />
  );
}
