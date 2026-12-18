import React, { ComponentProps } from 'react';
import { Ionicons } from '@react-native-vector-icons/ionicons/static';
import { colors } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({
  name,
  size = 22,
  color = colors.text,
}: {
  name: IconName | string;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name as IconName} size={size} color={color} />;
}
