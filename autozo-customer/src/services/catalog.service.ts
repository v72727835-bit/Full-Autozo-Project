import {
  CatalogItem,
  Category,
  CategoryId,
  GeoLocation,
  PartSource,
} from '../types/models';
import { CATEGORIES, COMMON_ITEMS } from '../data/catalog';
import { api } from './api/client';
import { isCategory } from './live';

interface ShopItem {
  id: string;
  categoryId: string;
  name: string;
  group: string;
  partNumber?: string;
  brand?: string;
  source?: string;
  priceFrom: number;
  priceTo: number;
  durationMins?: number;
  shops: number;
  fits?: string;
}

async function shopItems(
  f: { q?: string; category?: string },
  near: GeoLocation | null,
): Promise<CatalogItem[]> {
  const q = Object.entries({
    ...f,
    ...(near ? { lat: near.latitude, lng: near.longitude } : {}),
  })
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  const rows = await api<ShopItem[]>(`/public/parts?${q}`);
  return rows
    .filter(r => isCategory(r.categoryId))
    .map(({ brand, source, fits, ...r }) => ({
      ...r,
      categoryId: r.categoryId as CategoryId,
      brands: brand ? [brand] : undefined,
      sources: source ? [source as PartSource] : undefined,
      note: fits || undefined,
    }));
}

/** What shops near the customer sell in this category, then the usual requests. */
export async function getItems(
  categoryId: CategoryId,
  near: GeoLocation | null,
): Promise<CatalogItem[]> {
  const real = await shopItems({ category: categoryId }, near);
  const names = new Set(real.map(i => i.name.toLowerCase()));
  return [
    ...real,
    ...COMMON_ITEMS.filter(
      i => i.categoryId === categoryId && !names.has(i.name.toLowerCase()),
    ),
  ];
}

export interface SearchResult {
  items: CatalogItem[];
  categories: Category[];
}

/** Our own list says it one way, people also say it the other way. */
const SAME_PART: Record<string, string> = {
  headlight: 'headlamp',
  taillight: 'tail lamp',
};

/** Search by part name, part number, brand or service name. */
export async function searchCatalog(
  query: string,
  near: GeoLocation | null,
): Promise<SearchResult> {
  const q = query.trim();
  if (q.length < 2) return { items: [], categories: [] };
  const words = q.toLowerCase().split(/\s+/);
  const has = (text: string) =>
    words.every(w =>
      [w, SAME_PART[w] ?? w].some(x => text.toLowerCase().includes(x)),
    );
  const real = await shopItems({ q }, near);
  const names = new Set(real.map(i => i.name.toLowerCase()));
  return {
    items: [
      ...real,
      ...COMMON_ITEMS.filter(
        i => has(`${i.name} ${i.group}`) && !names.has(i.name.toLowerCase()),
      ),
    ].slice(0, 40),
    categories: CATEGORIES.filter(c => has(`${c.name} ${c.short}`)),
  };
}

export const POPULAR_SEARCHES = [
  'Brake pads',
  'Engine oil',
  'Battery',
  'Tyre',
  'General service',
  'AC service',
  'Dash camera',
];
