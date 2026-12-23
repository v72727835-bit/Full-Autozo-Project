import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /** Keeps sending the location and fetching alerts until stop(), also with the screen off. */
  start(apiUrl: string, token: string, lang: string): void;
  stop(): void;
  /** `state` is off, waiting, on or blocked. lat and lng are 0 until the phone has a position. */
  status(): Promise<{ state: string; lat: number; lng: number }>;
}

export default TurboModuleRegistry.get<Spec>('Duty');
