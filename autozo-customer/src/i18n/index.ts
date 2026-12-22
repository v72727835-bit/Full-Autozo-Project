import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { hi } from './hi';

export type Lang = 'en' | 'hi';
export type Vars = Record<string, string | number>;

export const langOf = (setting: string): Lang =>
  setting === 'हिन्दी' ? 'hi' : 'en';

/**
 * English text is the key. Hindi comes from ./hi.ts; anything missing falls back to English.
 * Placeholders like {name} are filled from vars.
 */
export function translate(text: string, lang: Lang, vars?: Vars): string {
  let out = lang === 'hi' ? hi[text] ?? text : text;
  if (vars) {
    for (const k of Object.keys(vars))
      out = out.split(`{${k}}`).join(String(vars[k]));
  }
  return out;
}

/** Translate a string that may have surrounding spaces, e.g. "Hello " inside a sentence. */
export function translatePadded(text: string, lang: Lang): string {
  if (lang === 'en') return text;
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m || !m[2]) return text;
  return m[1] + translate(m[2], lang) + m[3];
}

export function useLang(): Lang {
  return useAppStore(s => langOf(s.settings.language));
}

export function useT() {
  const lang = useLang();
  return useCallback(
    (text: string, vars?: Vars) => translate(text, lang, vars),
    [lang],
  );
}

/** For code outside React (alerts built in handlers read this at call time). */
export const tNow = (text: string, vars?: Vars) =>
  translate(text, langOf(useAppStore.getState().settings.language), vars);
