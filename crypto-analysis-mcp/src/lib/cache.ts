interface Entry<T> {
  expires: number;
  value?: T;
  promise?: Promise<T>;
}

const MAX_ENTRIES = 1000;
const store = new Map<string, Entry<unknown>>();

/**
 * Returns a cached value if fresh, otherwise runs loader once (concurrent callers
 * share the same in-flight promise). Failed loads are not cached.
 */
export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit) {
    if (hit.promise) return hit.promise;
    if (hit.expires > now) return hit.value as T;
    store.delete(key);
  }
  if (ttlMs <= 0) return loader();
  const promise = loader();
  store.set(key, { expires: Infinity, promise });
  try {
    const value = await promise;
    store.delete(key);
    store.set(key, { expires: Date.now() + ttlMs, value });
    if (store.size > MAX_ENTRIES) {
      const oldest = store.keys().next().value;
      if (oldest !== undefined) store.delete(oldest);
    }
    return value;
  } catch (err) {
    store.delete(key);
    throw err;
  }
}

export function clearCache(): void {
  store.clear();
}
