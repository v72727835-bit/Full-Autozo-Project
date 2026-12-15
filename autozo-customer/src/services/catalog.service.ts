import { CatalogItem, CategoryId, Vehicle } from '../types/models';
import { CATALOG } from '../mocks/catalog';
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

export async function searchCatalog(query: string): Promise<CatalogItem[]> {
  await delay(300);
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return CATALOG.filter(
    i => i.name.toLowerCase().includes(q) || i.group.toLowerCase().includes(q),
  ).slice(0, 12);
}
