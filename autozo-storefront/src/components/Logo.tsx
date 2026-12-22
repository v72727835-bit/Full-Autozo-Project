import type { Store } from '../types';
import { link } from '../services/live';

/** The store's own logo: the uploaded picture, or its letters in the store colour. */
export function Logo({ store, size }: { store: Pick<Store, 'logoText' | 'logoUrl' | 'name'>; size?: 'sm' | 'big' }) {
  if (store.logoUrl) return <span className={`logo file ${size ?? ''}`}><img src={link(store.logoUrl)} alt={store.name} /></span>;
  return <span className={`logo ${size ?? ''}`}>{store.logoText}</span>;
}
