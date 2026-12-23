import { NavigationState } from '@react-navigation/native';

/** The phone app has no web addresses. The website's version is in webAddress.web.ts. */
export function useWebAddress(): {
  linking?: undefined;
  initialState?: undefined;
  documentTitle?: undefined;
  remember?: (state: NavigationState | undefined) => void;
} {
  return {};
}
