import { Platform, useWindowDimensions } from 'react-native';

/** True on the website in a computer-sized window: menu on top instead of tabs, and two columns. */
export const useWide = () =>
  useWindowDimensions().width >= 960 && Platform.OS === 'web';
