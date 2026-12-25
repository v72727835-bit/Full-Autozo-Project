import type { Listening, ListenOptions } from './speechTypes';

/** The part of the browser's speech recognition that is used here. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
const w = window as unknown as Record<
  'SpeechRecognition' | 'webkitSpeechRecognition',
  (new () => Recognition) | undefined
>;
const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;

/** Chrome, Edge and Safari can listen. Firefox cannot, so it shows no mic. */
export const canListen = !!Speech;

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Allow the microphone in your browser, then tap the mic.',
  'no-speech': 'We heard nothing. Tap the mic and speak again.',
  'audio-capture': 'No microphone found. Please type.',
  network: 'Please check your internet and try again.',
};

export function listen({ language, onText }: ListenOptions): Listening {
  const r = new Speech!();
  r.lang = language;
  r.interimResults = true;
  let text = '';
  let error = '';
  let stopped = false;
  const heard = new Promise<string>((resolve, reject) => {
    r.onresult = e => {
      text = Array.from(e.results, x => x[0].transcript)
        .join(' ')
        .trim();
      onText?.(text);
    };
    r.onerror = e => {
      error = e.error;
    };
    // Always comes last, also after an error.
    r.onend = () => {
      if (text || stopped) return resolve(text);
      reject(
        new Error(
          MESSAGES[error || 'no-speech'] ??
            'Voice search does not work here. Please type.',
        ),
      );
    };
    r.start();
  });
  return {
    heard,
    stop: () => {
      stopped = true;
      r.stop();
    },
    cancel: () => {
      stopped = true;
      r.onresult = null;
      text = '';
      r.abort();
    },
  };
}
