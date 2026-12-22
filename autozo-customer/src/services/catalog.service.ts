import { CatalogItem, Category, CategoryId, Vehicle } from '../types/models';
import { CATALOG, CATEGORIES } from '../mocks/catalog';
import { delay } from './api/client';

/** Parts and services that fit the given vehicle. */
export async function getFitment(
  _vehicle: Vehicle,
  categoryId?: CategoryId,
): Promise<CatalogItem[]> {
  await delay(600);
  return categoryId
    ? CATALOG.filter(i => i.categoryId === categoryId)
    : CATALOG;
}

export interface SearchHit {
  item: CatalogItem;
  /** What matched, so the row can show why it is here. */
  matchedBy: 'name' | 'partNumber' | 'brand' | 'group';
  brand?: string;
}

export interface SearchResult {
  hits: SearchHit[];
  categories: Category[];
}

const norm = (s: string) => s.toLowerCase().replace(/[\s\-_.]/g, '');

/**
 * Free-text search: part name, part number, part brand or service name.
 * GET /catalog/search?q=… in production (scoped to the selected vehicle when there is one).
 */
export async function searchCatalog(query: string): Promise<SearchResult> {
  await delay(350);
  const q = query.trim().toLowerCase();
  if (q.length < 2) return { hits: [], categories: [] };
  const nq = norm(q);
  const hits: SearchHit[] = [];
  for (const item of CATALOG) {
    const brand = item.brands?.find(b => b.toLowerCase().includes(q));
    if (item.partNumber && norm(item.partNumber).includes(nq))
      hits.push({ item, matchedBy: 'partNumber' });
    else if (item.name.toLowerCase().includes(q))
      hits.push({ item, matchedBy: 'name' });
    else if (brand) hits.push({ item, matchedBy: 'brand', brand });
    else if (item.group.toLowerCase().includes(q))
      hits.push({ item, matchedBy: 'group' });
  }
  const order = { partNumber: 0, name: 1, brand: 2, group: 3 };
  hits.sort((a, b) => order[a.matchedBy] - order[b.matchedBy]);
  const categories = CATEGORIES.filter(
    c => c.name.toLowerCase().includes(q) || c.short.toLowerCase().includes(q),
  );
  return { hits: hits.slice(0, 20), categories };
}

export const POPULAR_SEARCHES = [
  'Brake pads',
  'Engine oil',
  'Battery',
  'Bosch',
  'Castrol',
  'MRF',
  'General service',
  'AC service',
  '16510M68K00',
];
