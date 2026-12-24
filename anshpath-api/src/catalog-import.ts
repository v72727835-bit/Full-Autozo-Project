import { z } from 'zod';
import { App, Ctx } from './app';
import { AppError } from './db';
import type * as T from './types';

/** One partner keeps at most this many items; one file cannot bring more either. */
export const MAX_ITEMS = 5000;

const cell = z.string().max(500).default('');
/** Every value arrives as the text of its cell, so one bad cell stops its own row and not the whole file. */
export const importInput = z.object({
  /** Only look: says what each row would do, and saves nothing. */
  check: z.boolean(),
  /** For new items whose row names no category. */
  category: cell,
  rows: z.array(z.object({ row: z.number().int().min(1), kind: cell, category: cell, name: cell, source: cell, partNumber: cell, brand: cell, stock: cell, price: cell, warranty: cell, fits: cell, duration: cell })).min(1, 'The file has no items').max(MAX_ITEMS, `One file can have up to ${MAX_ITEMS} items`),
});
type Row = z.output<typeof importInput>['rows'][number];
export interface RowResult { row: number; what: 'add' | 'update' | 'error'; name: string; partNumber?: string; price?: number; stock?: number; problem?: string }

const tidy = (s = '') => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const wrong = (text: string): never => { throw new AppError(text); };

/** "₹1,624.50" is 1624.5; an empty cell is undefined. */
function amount(text: string, what: string, max: number, whole = true): number | undefined {
  const t = text.trim().replace(/^(₹|rs\.?|inr)\s*/i, '').replace(/\s*\/-$/, '').replace(/[,\s]/g, '');
  if (!t) return undefined;
  if (!/^\d+(\.\d+)?$/.test(t)) return wrong(`${what} must be a number, not "${text.trim().slice(0, 30)}"`);
  const n = Math.round(Number(t) * 100) / 100;
  if (whole && !Number.isInteger(n)) return wrong(`${what} must be a whole number`);
  return n > max ? wrong(`${what} is too big`) : n;
}
function words(text: string, what: string, max: number): string | undefined {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > max ? wrong(`${what} is too long, use up to ${max} letters`) : t || undefined;
}
const KINDS: Record<string, 'product' | 'service'> = { product: 'product', part: 'product', productpart: 'product', service: 'service' };
const SOURCES: Record<string, string> = { oem: 'OEM', oes: 'OES', aftermarket: 'Aftermarket' };

/**
 * Adds and updates a partner's items from a file. A part that is already in the list (same part number and
 * brand) or a service (same category and name) is updated, and its empty cells keep the saved value, so the
 * same file can be uploaded again with new prices and stock. Rows with a mistake are left out and reported.
 */
export function importCatalog(app: App, c: Ctx, p: T.Partner, { check, category: usual, rows }: z.output<typeof importInput>) {
  const saved = app.items.find({ owner: c.address });
  const parts = new Map<string, T.Item[]>(); const services = new Map<string, T.Item>();
  const serviceKey = (category: string, name: string) => `${category}:${tidy(name)}`;
  for (const i of saved) {
    if (i.kind === 'product') { const k = tidy(i.partNumber); if (k) parts.set(k, [...(parts.get(k) ?? []), i]); }
    else services.set(serviceKey(i.category, i.name), i);
  }
  const mine = p.categories.map((id) => app.category(id));
  const find = (said: string) => mine.find((x) => tidy(x.name) === tidy(said) || tidy(x.id) === tidy(said)) ?? wrong(`"${said.trim().slice(0, 40)}" is not a category of your business`);
  const other = usual.trim() ? find(usual) : mine.length === 1 ? mine[0] : undefined;
  const usedBy = new Map<string, number>(); const taken = new Set<string>(); const add: T.Item[] = []; const update: T.Item[] = [];

  const read = (r: Row): RowResult => {
    const name = words(r.name, 'Name', 120); const partNumber = words(r.partNumber, 'Part number', 60)?.toUpperCase(); const brand = words(r.brand, 'Brand', 60);
    const stock = amount(r.stock, 'Stock', 1_000_000); const price = amount(r.price, 'Price', 10_000_000, false);
    const warrantyMonths = amount(r.warranty, 'Warranty', 600); const durationMins = amount(r.duration, 'Time needed', 100_000); const fitsText = words(r.fits, 'Fits', 300);
    if (price === 0) wrong('Enter the price');

    const named = r.category.trim() ? find(r.category) : undefined; const category = named ?? other;
    const said = r.kind.trim() ? KINDS[tidy(r.kind)] ?? wrong('Type must be Product or Service') : undefined;
    const kind = said ?? (partNumber || stock !== undefined ? 'product' : durationMins !== undefined || category?.kind !== 'product' ? 'service' : 'product');
    const source = r.source.trim() ? SOURCES[tidy(r.source)] ?? wrong('Part type must be OEM, OES or Aftermarket') : undefined;

    let old: T.Item | undefined; let key: string;
    if (kind === 'product') {
      const k = tidy(partNumber); if (!k) wrong('Enter the part number');
      if (/^\d(\.\d+)?E\+\d+$/.test(partNumber!)) wrong('Excel changed this part number. Set the column to Text and type it again');
      const same = parts.get(k) ?? [];
      if (!brand && same.length > 1) wrong('You have this part number in more than one brand. Enter the brand');
      old = brand ? same.find((x) => tidy(x.brand) === tidy(brand)) ?? same.find((x) => !x.brand && !taken.has(x.id)) : same[0];
      key = `part:${k}:${tidy(brand ?? old?.brand)}`;
    } else {
      if (!name) wrong('Enter a name');
      const cat = category ?? wrong('Enter the category');
      old = services.get(serviceKey(cat.id, name!)); key = `service:${serviceKey(cat.id, name!)}`;
    }
    if (usedBy.has(key)) wrong(`Same item as row ${usedBy.get(key)}`);

    const cat = named?.id ?? old?.category ?? other?.id ?? wrong('Enter the category');
    const title = name ?? old?.name ?? wrong('Enter a name'); if (title.length < 2) wrong('Enter a name');
    const cost = price ?? old?.price ?? wrong('Enter the price');
    const goods = kind === 'product';
    const item: T.Item = {
      ...(old ?? { id: '', owner: c.address, description: '', active: true }), category: cat, kind, name: title, price: cost,
      partNumber: goods ? old?.partNumber ?? partNumber : undefined, brand: goods ? brand ?? old?.brand : undefined, source: goods ? source ?? old?.source : undefined, stock: goods ? stock ?? old?.stock ?? 0 : undefined,
      fitsText: fitsText ?? old?.fitsText ?? '', durationMins: goods ? undefined : durationMins ?? old?.durationMins ?? 60, warrantyMonths: warrantyMonths ?? old?.warrantyMonths ?? 0,
    };
    usedBy.set(key, r.row); if (old) taken.add(old.id); (old ? update : add).push(item);
    return { row: r.row, what: old ? 'update' : 'add', name: title, partNumber: item.partNumber, price: cost, stock: item.stock };
  };

  const result = rows.map((r): RowResult => {
    try { return read(r); } catch (e) {
      if (!(e instanceof AppError)) throw e;
      return { row: r.row, what: 'error', name: (r.name.trim() || r.partNumber.trim()).slice(0, 120), problem: e.message };
    }
  });
  if (saved.length + add.length > MAX_ITEMS) throw new AppError(`You can keep up to ${MAX_ITEMS} items. You have ${saved.length} and this file adds ${add.length}.`);
  if (!check) {
    update.forEach((i) => app.items.save(i));
    // The list shows the newest first, so the last row goes in first and the file's own order is kept.
    add.reverse().forEach((i) => app.items.insert({ ...i, id: app.sql.nextId('CT') }));
  }
  return { added: add.length, updated: update.length, rows: result };
}
