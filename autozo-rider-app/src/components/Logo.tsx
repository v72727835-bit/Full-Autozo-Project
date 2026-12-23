import React from 'react';
import { Image } from 'react-native';

export const Logo = ({ width }: { width: number }) => (
  <Image
    source={require('../assets/logo.png')}
    style={{ width, height: (width * 271) / 640 }}
    accessibilityLabel="änshpath Rider"
  />
);
