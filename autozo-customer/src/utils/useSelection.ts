import { useCallback, useState } from 'react';
import { CatalogItem } from '../types/models';

export function useSelection() {
  const [selected, setSelected] = useState<Record<string, CatalogItem>>({});
  const toggle = useCallback((item: CatalogItem) => {
    setSelected(s => {
      const next = { ...s };
      if (next[item.id]) delete next[item.id];
      else next[item.id] = item;
      return next;
    });
  }, []);
  const clear = useCallback(() => setSelected({}), []);
  const items = Object.values(selected);
  return {
    selected,
    toggle,
    clear,
    items,
    count: items.length,
    estimate: items.reduce((s, i) => s + i.priceFrom, 0),
  };
}
