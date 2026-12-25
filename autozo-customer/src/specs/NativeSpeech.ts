import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /** Opens the phone's own voice window. Gives '' when the customer closes it. */
  listen(language: string, prompt: string): Promise<string>;
}

/** Android only (SpeechModule.kt). */
export default TurboModuleRegistry.get<Spec>('Speech');
