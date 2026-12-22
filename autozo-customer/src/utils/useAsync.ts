import { useCallback, useEffect, useRef, useState } from 'react';

/** Load data with loading / error / refresh handled the same way on every screen. Reloads when `deps` change. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const key = JSON.stringify(deps);

  const run = useCallback(
    async (mode: 'load' | 'refresh' | 'silent' = 'load') => {
      if (mode === 'load') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      try {
        const d = await fnRef.current();
        if (alive.current) {
          setData(d);
          setError(null);
        }
      } catch (e: any) {
        if (alive.current)
          setError(e?.message ?? 'Please check your internet and try again.');
      } finally {
        if (alive.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    alive.current = true;
    run('load');
    return () => {
      alive.current = false;
    };
  }, [run, key]);

  return {
    data,
    error,
    loading,
    refreshing,
    reload: () => run('load'),
    refresh: () => run('refresh'),
    silentReload: () => run('silent'),
    setData,
  };
}
