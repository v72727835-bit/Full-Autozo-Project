/**
 * Reads the first sheet of a file as rows of text, and writes a small Excel file.
 * Excel (.xlsx) and OpenDocument (.ods) files are zip files with XML inside, which the browser can open by
 * itself, so no library is needed. Nothing in the file is ever run.
 */

/** `row` is the number the person sees at the left edge of the sheet. */
export interface SheetRow { row: number; cells: string[] }

export const SHEET_ACCEPT = '.xlsx,.xlsm,.xls,.ods,.csv,.tsv,.txt';
const MAX_FILE = 10 * 1024 * 1024;
const MAX_OPEN = 80 * 1024 * 1024;
const MAX_COLUMNS = 60;
const DAMAGED = 'This file could not be opened. Save it again as Excel (.xlsx) or CSV and try once more.';

export async function readSheet(file: File): Promise<SheetRow[]> {
  if (file.size > MAX_FILE) throw new Error('This file is too big. The limit is 10 MB.');
  const b = new Uint8Array(await file.arrayBuffer());
  const starts = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new Error('This is an old Excel file (.xls), or it has a password. Open it in Excel, choose Save As, pick Excel Workbook (.xlsx) and upload that.');
  if (starts(0x25, 0x50, 0x44, 0x46) || starts(0xff, 0xd8) || starts(0x89, 0x50, 0x4e)) throw new Error('A photo or PDF cannot be read as a list. Upload an Excel or CSV file.');
  if (starts(0x50, 0x4b)) return fromZip(b);
  const text = decode(b);
  // Many billing programs save a web page table under an .xls name.
  return /^\s*</.test(text) && /<table/i.test(text) ? fromHtml(text) : fromText(text);
}

const filled = (rows: SheetRow[]) => rows.map((r) => ({ row: r.row, cells: Array.from(r.cells, (c) => (c ?? '').trim()) })).filter((r) => r.cells.some(Boolean));

/* ---------------- CSV, TSV, text ---------------- */

function decode(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

function fromText(text: string): SheetRow[] {
  const first = text.split(/\r\n|\r|\n/).find((l) => l.trim()) ?? '';
  const mark = [',', ';', '\t', '|'].map((m) => ({ m, n: first.split(m).length })).sort((a, z) => z.n - a.n)[0].m;
  const rows: SheetRow[] = []; let cells: string[] = []; let cell = ''; let quoted = false; let row = 1;
  const endRow = () => { cells.push(cell); rows.push({ row: row++, cells }); cells = []; cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (ch === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (ch === mark) { cells.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; endRow(); }
    else cell += ch;
  }
  endRow();
  return filled(rows);
}

function fromHtml(text: string): SheetRow[] {
  const table = new DOMParser().parseFromString(text, 'text/html').querySelector('table')!;
  return filled([...table.rows].map((tr, i) => ({ row: i + 1, cells: [...tr.cells].slice(0, MAX_COLUMNS).map((td) => td.textContent ?? '') })));
}

/* ---------------- Excel and OpenDocument ---------------- */

type Open = (name: string) => Promise<Document | undefined>;

/** Opens a file inside the zip by name. The list of files is at the end of the zip. */
function unzip(b: Uint8Array): Open {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = b.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error(DAMAGED);
  const files = new Map<string, { method: number; size: number; at: number }>();
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    if (v.getUint32(at, true) !== 0x02014b50) throw new Error(DAMAGED);
    const nameLen = v.getUint16(at + 28, true);
    files.set(new TextDecoder().decode(b.subarray(at + 46, at + 46 + nameLen)), { method: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), at: v.getUint32(at + 42, true) });
    at += 46 + nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  let opened = 0;
  return async (name) => {
    const f = files.get(name);
    if (!f) return undefined;
    const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
    const raw = b.slice(from, from + f.size);
    const stream = new Blob([raw]).stream();
    const reader = (f.method === 0 ? stream : stream.pipeThrough(new DecompressionStream('deflate-raw'))).getReader();
    const text = new TextDecoder(); let out = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      opened += value.length;
      if (opened > MAX_OPEN) { void reader.cancel(); throw new Error('This file is too big. Split it into smaller files.'); }
      out += text.decode(value, { stream: true });
    }
    const doc = new DOMParser().parseFromString(out + text.decode(), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error(DAMAGED);
    return doc;
  };
}

async function fromZip(b: Uint8Array): Promise<SheetRow[]> {
  let rows: SheetRow[] | undefined;
  try {
    const open = unzip(b);
    const ods = await open('content.xml');
    rows = ods ? fromOds(ods) : await fromXlsx(open);
  } catch (e) {
    // Broken zip data fails with the browser's own technical words.
    throw e instanceof TypeError || e instanceof RangeError || e instanceof DOMException ? new Error(DAMAGED) : e;
  }
  if (!rows) throw new Error('This is not an Excel file. Upload an Excel (.xlsx), .ods or CSV file.');
  return filled(rows);
}

/** Files differ in the prefix they give the same tag, so tags are found by their plain name. */
const tags = (from: Document | Element, name: string) => [...from.getElementsByTagNameNS('*', name)];
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL_STRICT = 'http://purl.oclc.org/ooxml/officeDocument/relationships';
/** Excel keeps 0.1 + 0.2 as 0.30000000000000004; people see 0.3. */
const plain = (n: string) => { const x = Number(n); return n.trim() && Number.isFinite(x) ? String(Number(x.toPrecision(15))) : n; };

async function fromXlsx(open: Open): Promise<SheetRow[] | undefined> {
  const book = await open('xl/workbook.xml');
  if (!book) return undefined;
  const sheet = tags(book, 'sheet').find((s) => !s.getAttribute('state') || s.getAttribute('state') === 'visible');
  const id = sheet?.getAttributeNS(REL, 'id') ?? sheet?.getAttributeNS(REL_STRICT, 'id');
  const links = await open('xl/_rels/workbook.xml.rels');
  const target = links && tags(links, 'Relationship').find((r) => r.getAttribute('Id') === id)?.getAttribute('Target');
  const doc = target && (await open(target.startsWith('/') ? target.slice(1) : `xl/${target}`));
  if (!doc) return undefined;
  // Text inside <rPh> is a reading aid for Japanese, not part of the value.
  const textOf = (el: Element) => tags(el, 't').filter((t) => (t.parentNode as Element).localName !== 'rPh').map((t) => t.textContent).join('');
  const strings = await open('xl/sharedStrings.xml');
  const shared = strings ? tags(strings, 'si').map(textOf) : [];
  let last = 0;
  return tags(doc, 'row').map((r) => {
    last = Number(r.getAttribute('r')) || last + 1;
    const cells: string[] = []; let col = -1;
    for (const c of tags(r, 'c')) {
      const letters = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
      col = letters ? [...letters].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : col + 1;
      if (col >= MAX_COLUMNS) break;
      const type = c.getAttribute('t'); const value = tags(c, 'v')[0]?.textContent ?? '';
      cells[col] = type === 's' ? shared[Number(value)] ?? '' : type === 'inlineStr' ? textOf(c) : type === 'str' || type === 'e' ? value : plain(value);
    }
    return { row: last, cells };
  });
}

function fromOds(doc: Document): SheetRow[] | undefined {
  const table = tags(doc, 'table')[0];
  if (!table) return undefined;
  const attr = (el: Element, name: string) => [...el.attributes].find((a) => a.localName === name)?.value;
  let row = 1;
  return tags(table, 'table-row').map((r) => {
    const cells: string[] = [];
    for (const c of [...r.children]) {
      if (!/table-cell$/.test(c.localName)) continue;
      const number = ['float', 'currency'].includes(attr(c, 'value-type') ?? '') ? attr(c, 'value') : undefined;
      const value = number !== undefined ? plain(number) : [...c.children].filter((x) => x.localName === 'p').map((x) => x.textContent).join(' ');
      for (let n = Number(attr(c, 'number-columns-repeated') ?? 1); n > 0 && cells.length < MAX_COLUMNS; n--) cells.push(value);
    }
    const out = { row, cells };
    row += Number(attr(r, 'number-rows-repeated') ?? 1);
    return out;
  });
}

/* ---------------- Writing ---------------- */

export interface NewSheet {
  name: string;
  rows: string[][];
  /** Column widths in letters. */
  widths: number[];
  /** Column number (from 0) to the only values it takes; Excel shows them as a list. */
  choices?: Record<number, string[]>;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letter = (i: number) => String.fromCharCode(65 + i);
const NS = 'http://schemas.openxmlformats.org';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** Sheets of text with a bold first row that stays on top. Every column is Text, so Excel keeps 00123 as it is. */
export function makeXlsx(sheets: NewSheet[]): Blob {
  const sheetXml = (s: NewSheet, i: number) => {
    const cell = (v: string, r: number, c: number) => `<c r="${letter(c)}${r + 1}" s="${r ? 1 : 2}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    const lists = Object.entries(s.choices ?? {});
    return `${HEAD}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"${i ? '' : ' tabSelected="1"'}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      + `<cols>${s.widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" style="1" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${s.rows.map((r, n) => `<row r="${n + 1}">${r.map((v, c) => cell(v, n, c)).join('')}</row>`).join('')}</sheetData>`
      + (lists.length ? `<dataValidations count="${lists.length}">${lists.map(([c, v]) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${letter(Number(c))}2:${letter(Number(c))}5001"><formula1>${esc(v[0])}</formula1></dataValidation>`).join('')}</dataValidations>` : '')
      + '</worksheet>';
  };
  // The allowed values sit in a hidden sheet: typed into the rule itself they may not be longer than 255 letters.
  const all = sheets.flatMap((s) => Object.values(s.choices ?? {}));
  const lists: NewSheet = { name: 'Lists', widths: all.map(() => 24), rows: Array.from({ length: Math.max(0, ...all.map((v) => v.length)) }, (_, r) => all.map((v) => v[r] ?? '')) };
  let n = 0;
  const ready = [...sheets.map((s) => ({ ...s, choices: s.choices && Object.fromEntries(Object.entries(s.choices).map(([c, v]) => [c, [`Lists!$${letter(n)}$1:$${letter(n++)}$${v.length}`]])) })), ...(all.length ? [lists] : [])];
  return zip({
    '[Content_Types].xml': `${HEAD}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ready.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets>${ready.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}"${s === lists ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="${NS}/package/2006/relationships">${ready.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${ready.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${HEAD}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ...Object.fromEntries(ready.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, i)])),
  });
}

function crc32(b: Uint8Array) {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); }
  return ~c >>> 0;
}

/** The files are a few KB, so they go in uncompressed. */
function zip(files: Record<string, string>): Blob {
  const parts: Uint8Array[] = []; const list: Uint8Array[] = []; let at = 0;
  const bytes = (...v: [size: 2 | 4, n: number][]) => { const d = new DataView(new ArrayBuffer(v.reduce((n, [s]) => n + s, 0))); let o = 0; for (const [s, n] of v) { if (s === 2) d.setUint16(o, n, true); else d.setUint32(o, n, true); o += s; } return new Uint8Array(d.buffer); };
  for (const [name, text] of Object.entries(files)) {
    const n = new TextEncoder().encode(name); const data = new TextEncoder().encode(text);
    // Version, flags (names are UTF-8), no compression, time, date (1 Jan 2026), checksum, sizes, name length, no extras.
    const about: [2 | 4, number][] = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x5c21], [4, crc32(data)], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
    const head = bytes([4, 0x04034b50], ...about);
    list.push(bytes([4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), n);
    parts.push(head, n, data); at += head.length + n.length + data.length;
  }
  const count = Object.keys(files).length; const size = list.reduce((s, x) => s + x.length, 0);
  return new Blob([...parts, ...list, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, at], [2, 0])] as BlobPart[], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
