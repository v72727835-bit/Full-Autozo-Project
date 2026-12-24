/** The product file: which columns it has, the empty format to download, and reading a filled one. */
import { makeXlsx, readSheet } from './sheet';
import { send } from './db';

const COLUMNS = [
  { key: 'kind', title: 'Type', also: ['item type', 'product or service'], width: 11, help: 'Product or Service', product: 'Product', service: 'Service' },
  { key: 'category', title: 'Category', also: ['product category'], width: 24, help: 'One of your own categories. Can stay empty if you have only one', product: '', service: '' },
  { key: 'name', title: 'Name', also: ['item', 'item name', 'product', 'product name', 'part name', 'service name', 'description', 'item description', 'part description', 'particulars'], width: 30, help: 'Name the customer sees. Always needed', product: 'Front brake pads', service: 'General service' },
  { key: 'source', title: 'Part type', also: ['source', 'part source', 'quality'], width: 14, help: 'OEM, OES or Aftermarket. Only for products', product: 'OES', service: '' },
  { key: 'partNumber', title: 'Part number', also: ['part no', 'part num', 'partno', 'part code', 'oem number', 'oem no', 'item code', 'sku', 'part'], width: 20, help: 'Needed for every product', product: '55810M68P00', service: '' },
  { key: 'brand', title: 'Brand', also: ['part brand', 'make', 'manufacturer', 'company'], width: 16, help: 'Maker of the part. Only for products', product: 'Bosch', service: '' },
  { key: 'stock', title: 'Stock (pieces)', also: ['qty', 'quantity', 'stock qty', 'stock quantity', 'closing stock', 'available stock'], width: 15, help: 'How many you have. Empty means 0 for a new product', product: '12', service: '' },
  { key: 'price', title: 'Price (₹, before GST)', also: ['rate', 'selling price', 'sale price', 'unit price', 'price before gst', 'price rs', 'price inr'], width: 21, help: 'Your price without GST. Always needed', product: '1450', service: '2500' },
  { key: 'warranty', title: 'Warranty (months)', also: ['warranty months'], width: 18, help: 'Empty means no warranty', product: '6', service: '1' },
  { key: 'fits', title: 'Fits (vehicles)', also: ['fitment', 'vehicle', 'vehicles', 'model', 'models', 'vehicle model', 'compatible with'], width: 34, help: 'Vehicles this is for', product: 'Maruti Swift / Dzire 2017-2024', service: 'All cars' },
  { key: 'duration', title: 'Time needed (minutes)', also: ['duration', 'time', 'time needed', 'minutes'], width: 22, help: 'Only for services. Empty means 60', product: '', service: '180' },
] as const;
type Key = (typeof COLUMNS)[number]['key'];

export type FileRow = { row: number } & Partial<Record<Key, string>>;
export interface RowResult { row: number; what: 'add' | 'update' | 'error'; name: string; partNumber?: string; price?: number; stock?: number; problem?: string }
export interface ImportResult { added: number; updated: number; rows: RowResult[] }

/** "Price (₹, before GST)", "PRICE" and "price " are the same column. */
const tidy = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const NAMES = new Map<string, Key>(COLUMNS.flatMap((c) => [c.title, ...c.also].map((n) => [tidy(n), c.key] as const)));

function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/** Examples stay on their own sheet, so nobody uploads them as real items. */
export function downloadExcelFormat(categories: string[]) {
  save(makeXlsx([
    { name: 'Items', rows: [COLUMNS.map((c) => c.title)], widths: COLUMNS.map((c) => c.width), choices: { 0: ['Product', 'Service'], 1: categories, 3: ['OEM', 'OES', 'Aftermarket'] } },
    { name: 'How to fill', widths: [24, 62, 32, 24], rows: [['Column', 'What to write', 'Example product', 'Example service'], ...COLUMNS.map((c) => [c.title, c.key === 'category' ? `${c.help}: ${categories.join(', ')}` : c.help, c.product, c.service])] },
  ]), 'anshpath-products.xlsx');
}

/** The mark at the start tells Excel that the file is UTF-8, else ₹ turns into odd letters. */
export const downloadCsvFormat = () => save(new Blob(['\ufeff', COLUMNS.map((c) => (c.title.includes(',') ? `"${c.title}"` : c.title)).join(','), '\r\n'], { type: 'text/csv;charset=utf-8' }), 'anshpath-products.csv');

export async function readCatalogFile(file: File): Promise<FileRow[]> {
  const sheet = await readSheet(file);
  // A shop's own list often has its name and address above the column names.
  const columnsOf = (cells: string[]) => { const seen = new Set<Key>(); return cells.map((c) => { const k = NAMES.get(tidy(c)); if (!k || seen.has(k)) return undefined; seen.add(k); return k; }); };
  const heads = sheet.slice(0, 20).map((r) => columnsOf(r.cells));
  const best = heads.reduce((b, h, i) => (h.filter(Boolean).length > (heads[b]?.filter(Boolean).length ?? 0) ? i : b), 0);
  const columns = heads[best] ?? [];
  if (!columns.includes('name') && !columns.includes('partNumber')) throw new Error('We could not find the column names. Use our format: the first row needs Name, Part number and Price.');
  const rows = sheet.slice(best + 1).map((r) => {
    const out: FileRow = { row: r.row };
    columns.forEach((k, i) => { if (k && r.cells[i]) out[k] = r.cells[i].slice(0, 500); });
    return out;
  }).filter((r) => Object.keys(r).length > 1);
  if (!rows.length) throw new Error('The file has no items yet. Fill one row for each item and upload it again.');
  return rows;
}

/** With `check` the server only says what each row would do. `category` is for new items whose row names none. */
export const importCatalog = (rows: FileRow[], category: string, check: boolean) => send<ImportResult>('importCatalog', { rows, category, check }, undefined, check);
