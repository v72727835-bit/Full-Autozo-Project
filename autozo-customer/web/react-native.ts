/** `react-native` for the website: react-native-web, plus the parts that do nothing useful there. */
export * from 'react-native-web';
export { Alert } from './alert';
export { Linking } from './linking';
export { Share } from './share';
/** Browsers ask for permission by themselves; Android's own question is never used here. */
export const PermissionsAndroid = {};
