import { Linking } from 'react-native';

/** Opens a page whose address comes a moment after the tap. */
export const preparePage = () => ({
  open: (url: string) => Linking.openURL(url),
  cancel: () => {},
});
