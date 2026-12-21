import type { Store } from '../types';

/** The store's own logo: the uploaded file (demo shows its name) or the text mark in the store colour. */
export function Logo({ store, size }: { store: Store; size?: 'sm' | 'big' }) {
  if (store.logoFile) {
    return <span className={`logo file ${size ?? ''}`} title={store.logoFile}>{store.logoText}<br />logo</span>;
  }
  return <span className={`logo ${size ?? ''}`}>{store.logoText}</span>;
}
