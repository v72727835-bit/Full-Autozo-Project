import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Icon } from './Icon';

export interface Column<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  /** Value used for sorting and CSV export. Leave out to make the column unsortable. */
  value?: (row: T) => string | number;
  num?: boolean;
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string;
  pageSize?: number;
  csvName?: string;
  empty?: string;
  /** Optional bulk action: rows get a checkbox and these buttons act on the ticked rows. */
  bulkActions?: { label: string; danger?: boolean; run: (rows: T[]) => void }[];
  initialSort?: { key: string; dir: 'asc' | 'desc' };
}

function toCsv<T>(rows: T[], columns: Column<T>[]) {
  const cols = columns.filter((c) => c.value);
  const esc = (v: string | number) => {
    // A leading = or + would run as a formula in Excel, so text starting that way gets a quote mark first.
    const s = typeof v !== 'number' && /^[=+\-@\t\r]/.test(v ?? '') ? `'${v}` : String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => esc(c.label)).join(','), ...rows.map((r) => cols.map((c) => esc(c.value!(r))).join(','))].join('\n');
}

export function DataTable<T>({ rows, columns, rowKey, onRowClick, rowClassName, pageSize = 15, csvName, empty = 'Nothing to show', bulkActions, initialSort }: Props<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(initialSort ?? null);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.value) return rows;
    const get = col.value;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.dir === 'asc' ? r : -r;
    });
  }, [rows, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => {
    if (page >= pages) setPage(0);
  }, [page, pages]);
  const view = sorted.slice(page * pageSize, page * pageSize + pageSize);

  const clickSort = (c: Column<T>) => {
    if (!c.value) return;
    setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: c.num ? 'desc' : 'asc' }));
  };

  const download = () => {
    const blob = new Blob(['\ufeff', toCsv(sorted, columns)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${csvName ?? 'list'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pickedRows = sorted.filter((r) => picked.has(rowKey(r)));
  const allOnPage = view.length > 0 && view.every((r) => picked.has(rowKey(r)));

  return (
    <div className="datatable">
      {(bulkActions && pickedRows.length > 0) && (
        <div className="bulkbar">
          <span>{pickedRows.length} selected</span>
          {bulkActions.map((b) => (
            <button key={b.label} className={b.danger ? 'btn danger small' : 'btn primary small'} onClick={() => { b.run(pickedRows); setPicked(new Set()); }}>{b.label}</button>
          ))}
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {bulkActions && (
                <th className="check">
                  <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={(e) => {
                    const next = new Set(picked);
                    view.forEach((r) => (e.target.checked ? next.add(rowKey(r)) : next.delete(rowKey(r))));
                    setPicked(next);
                  }} />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={`${c.num ? 'num' : ''} ${c.value ? 'sortable' : ''}`} onClick={() => clickSort(c)}
                  aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} tabIndex={c.value ? 0 : undefined}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clickSort(c); } }}>
                  {c.label}
                  {sort?.key === c.key && <span className="sort-arrow"><Icon name={sort.dir === 'asc' ? 'up' : 'down'} size={12} bold /></span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const k = rowKey(r);
              return (
                <tr key={k} className={`${onRowClick ? 'clickable' : ''} ${rowClassName?.(r) ?? ''}`} onClick={() => onRowClick?.(r)}
                  tabIndex={onRowClick ? 0 : undefined} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick?.(r); }}>
                  {bulkActions && (
                    <td className="check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Select ${k}`} checked={picked.has(k)} onChange={(e) => {
                        const next = new Set(picked);
                        if (e.target.checked) next.add(k); else next.delete(k);
                        setPicked(next);
                      }} />
                    </td>
                  )}
                  {columns.map((c, i) => <td key={c.key} data-label={c.label || undefined} className={`${c.num ? 'num' : ''} ${i === 0 ? 'lead' : ''}`}>{c.render(r)}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!view.length && <div className="empty">{empty}</div>}
      </div>
      <div className="table-foot">
        <span className="small muted">{sorted.length ? `${page * pageSize + 1} to ${Math.min(sorted.length, (page + 1) * pageSize)} of ${sorted.length}` : '0 results'}</span>
        <div className="row gap-sm">
          {csvName && <button className="btn ghost small" onClick={download}>Export CSV</button>}
          {pages > 1 && (
            <>
              <button className="btn ghost small" disabled={page === 0} onClick={() => setPage(page - 1)}><Icon name="back" size={14} bold />Previous</button>
              <span className="small nowrap">Page {page + 1} of {pages}</span>
              <button className="btn ghost small" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next<Icon name="next" size={14} bold /></button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
