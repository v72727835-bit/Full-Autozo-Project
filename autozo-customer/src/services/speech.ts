import NativeSpeech from '../specs/NativeSpeech';
import { Listening, ListenOptions } from './speechTypes';

export const canListen = !!NativeSpeech;

/** The phone shows its own voice window, so the app needs no microphone permission. */
export function listen({ language, prompt }: ListenOptions): Listening {
  let cancelled = false;
  return {
    heard: NativeSpeech!.listen(language, prompt).then(
      text => (cancelled ? '' : text),
      () => {
        throw new Error('Voice search does not work here. Please type.');
      },
    ),
    stop: () => {},
    cancel: () => {
      cancelled = true;
    },
  };
}
