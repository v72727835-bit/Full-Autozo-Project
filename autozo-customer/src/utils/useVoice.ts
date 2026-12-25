import { useCallback, useEffect, useRef, useState } from 'react';
import { canListen, listen } from '../services/speech';
import { Listening } from '../services/speechTypes';
import { useLang, useT } from '../i18n';

/** Listens in the language of the app. `onHeard` gets the words once the customer is done. */
export function useVoice(onHeard: (text: string) => void) {
  const t = useT();
  const lang = useLang();
  const now = useRef<Listening | null>(null);
  const done = useRef(onHeard);
  done.current = onHeard;
  const [listening, setListening] = useState(false);
  const [words, setWords] = useState('');
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (!canListen || now.current) return;
    setError(null);
    setWords('');
    setListening(true);
    let me: Listening | null = null;
    try {
      me = listen({
        language: lang === 'hi' ? 'hi-IN' : 'en-IN',
        prompt: t('Say a part or service'),
        onText: setWords,
      });
      now.current = me;
      const text = await me.heard;
      if (now.current === me && text) done.current(text);
    } catch (e: any) {
      if (now.current === me) setError(e?.message ?? 'Could not search');
    } finally {
      if (now.current === me) {
        now.current = null;
        setListening(false);
      }
    }
  }, [lang, t]);

  const stop = useCallback(() => now.current?.stop(), []);
  const cancel = useCallback(() => {
    const me = now.current;
    now.current = null;
    me?.cancel();
    setListening(false);
    setError(null);
  }, []);
  useEffect(() => cancel, [cancel]);

  return { listening, words, error, start, stop, cancel };
}
