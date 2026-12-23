import { useCallback } from 'react';
import { Lang, useStore } from '../store';
import { hi } from './hi';

export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

/**
 * English text is the key. Hindi comes from ./hi.ts; anything missing falls back to English.
 * Placeholders like {name} are filled from vars.
 */
export function translate(text: string, lang: Lang, vars?: Vars): string {
  let out = lang === 'hi' ? hi[text] ?? text : text;
  for (const k of Object.keys(vars ?? {}))
    out = out.split(`{${k}}`).join(String(vars![k]));
  return out;
}

/** Translate a string that may have surrounding spaces. */
export function translatePadded(text: string, lang: Lang): string {
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return m && m[2] ? m[1] + translate(m[2], lang) + m[3] : text;
}

export const useLang = () => useStore(s => s.lang);

export function useT(): T {
  const lang = useLang();
  return useCallback((text, vars) => translate(text, lang, vars), [lang]);
}
