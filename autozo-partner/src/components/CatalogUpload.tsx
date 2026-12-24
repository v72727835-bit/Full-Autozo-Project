import { useState } from 'react';
import { downloadCsvFormat, downloadExcelFormat, FileRow, importCatalog, ImportResult, readCatalogFile } from '../services/catalog-file';
import { SHEET_ACCEPT } from '../services/sheet';
import { toast } from '../services/live';
import { inr } from '../lib';
import { Badge, Drawer, Field, FilePick, TableWrap } from './ui';

const SHOWN = 50;
const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/** Many items at once from a file. The server checks the file first; nothing is saved before the partner says so. */
export function CatalogUpload({ categories, onClose }: { categories: string[]; onClose: () => void }) {
  const [file, setFile] = useState('');
  const [rows, setRows] = useState<FileRow[]>([]);
  const [seen, setSeen] = useState<ImportResult | null>(null);
  const [category, setCategory] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (read: () => Promise<FileRow[]>, usual: string) => {
    setSeen(null); setProblem(''); setBusy(true);
    try {
      const list = await read(); setRows(list);
      const r = await importCatalog(list, usual, true);
      if (r.ok) setSeen(r.result); else setProblem(r.error);
    } catch (e) { setProblem((e as Error).message); }
    setBusy(false);
  };
  const pick = (f: File) => { setFile(f.name); setRows([]); void check(() => readCatalogFile(f), category); };
  const choose = (c: string) => { setCategory(c); if (rows.length) void check(async () => rows, c); };
  const save = async () => {
    setBusy(true);
    const r = await importCatalog(rows, category, false);
    setBusy(false);
    if (!r.ok) return;
    toast([r.result.added && `${items(r.result.added)} added`, r.result.updated && `${items(r.result.updated)} updated`].filter(Boolean).join(', '), 'ok');
    onClose();
  };

  const good = seen?.rows.filter((r) => r.what !== 'error') ?? [];
  const bad = seen?.rows.filter((r) => r.what === 'error') ?? [];
  return (
    <Drawer open title="Upload a file" onClose={onClose} footer={
      <div className="row gap">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <div className="grow" />
        <button className="btn primary" disabled={busy || !good.length} onClick={save}>{good.length ? `Save ${items(good.length)}` : 'Save items'}</button>
      </div>
    }>
      <div className="file-steps">
        <section>
          <h3>1. Download the format</h3>
          <p className="muted">It has every column of the Add item form. Fill one row for each part or service. The Excel file also explains each column.</p>
          <div className="row gap wrap">
            <button className="btn ghost" onClick={() => downloadExcelFormat(categories)}>Excel format</button>
            <button className="btn ghost" onClick={downloadCsvFormat}>CSV format</button>
          </div>
        </section>
        <section>
          <h3>2. Upload the filled file</h3>
          {categories.length > 1 && (
            <Field label="Category for rows that have none">
              <select className="input" value={category} disabled={busy} onChange={(e) => choose(e.target.value)}>
                <option value="">Choose, if your file has no Category column</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
          )}
          <FilePick label="Product file" accept={SHEET_ACCEPT} file={file || undefined} onPick={pick} hint="Excel (.xlsx), ODS, CSV, TSV or text" />
          <p className="small muted">Your own list works too, if its first row has names like Name, Part number, Brand, Stock and Price. A part you already have is updated, not added twice.</p>
          <div role="status">
            {busy && !seen && <p className="muted">Checking the file…</p>}
            {problem && <p className="error">{problem}</p>}
          </div>
        </section>
        {seen && (
          <section>
            <h3>3. Check and save</h3>
            <p>{[seen.added && `${items(seen.added)} new`, seen.updated && `${items(seen.updated)} to update`, bad.length && `${bad.length} ${bad.length === 1 ? 'row' : 'rows'} with a mistake`].filter(Boolean).join(', ')}.</p>
            {bad.length > 0 && (
              <div>
                <p className="small muted">These rows will be left out. Correct them in the file and upload it again.</p>
                <ul className="req-list">{bad.slice(0, SHOWN).map((r) => <li key={r.row}>Row {r.row}{r.name && `, ${r.name}`}: {r.problem}</li>)}</ul>
                {bad.length > SHOWN && <p className="small muted">And {bad.length - SHOWN} more rows.</p>}
              </div>
            )}
            {good.length > 0 && (
              <TableWrap>
                <table className="table compact">
                  <thead><tr><th>Item</th><th>Stock</th><th>Price</th><th>Result</th></tr></thead>
                  <tbody>
                    {good.slice(0, SHOWN).map((r) => (
                      <tr key={r.row}>
                        <td><strong>{r.name}</strong>{r.partNumber && <div className="small muted"><code>{r.partNumber}</code></div>}</td>
                        <td>{r.stock ?? ''}</td>
                        <td>{inr(r.price!)}</td>
                        <td><Badge value={r.what} label={r.what === 'add' ? 'New' : 'Update'} tone={r.what === 'add' ? 'mint' : 'blue'} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            )}
            {good.length > SHOWN && <p className="small muted">And {good.length - SHOWN} more items.</p>}
          </section>
        )}
      </div>
    </Drawer>
  );
}
