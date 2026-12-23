import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { dateTime, LABEL, toneFor, Tone } from '../lib';
import { Icon } from './Icon';
import type { Vehicle } from '../types';

export function Badge({ value, tone, label }: { value: string; tone?: Tone; label?: string }) {
  return <span className={`badge badge-${tone ?? toneFor(value)}`}>{label ?? LABEL[value] ?? value}</span>;
}

/** The page name goes into the bar that stays on top while the page scrolls. A store's public pages have no such bar and keep it here. */
export function PageHeader({ title, sub, actions, back }: { title: string; sub?: string; actions?: ReactNode; back?: { to: string; label: string } }) {
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setBar(document.getElementById('bar-title')), []);
  const name = (
    <>
      {back && <Link className="icon-btn bar-back" to={back.to} aria-label={`Back to ${back.label}`}><Icon name="back" size={20} bold /></Link>}
      <h1>{title}</h1>
    </>
  );
  return (
    <>
      {bar && createPortal(name, bar)}
      {(!bar || sub || actions) && (
        <div className="page-header">
          <div>
            {!bar && name}
            {sub && <p className="muted">{sub}</p>}
          </div>
          {actions && <div className="row gap wrap">{actions}</div>}
        </div>
      )}
    </>
  );
}

export function Card({ title, children, actions, className }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`card ${className ?? ''}`}>
      {(title || actions) && (
        <div className="card-head">
          {title && <h3>{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone = 'mint' }: { label: string; value: string | number; hint?: string; tone?: Tone }) {
  return (
    <div className={`stat stat-${value === 0 || value === '₹0' ? 'none' : tone}`}>
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="small muted">{hint}</span>}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} className={o.value === value ? 'tab active' : 'tab'} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && <span className="tab-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input className="input search" type="search" aria-label={placeholder} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export function Drawer({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const panel = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    document.body.style.setProperty('--bar', `${window.innerWidth - document.documentElement.clientWidth}px`);
    document.body.classList.add('locked');
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab' || !panel.current) return;
      const stops = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')].filter((x) => x.offsetParent);
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge || (e.shiftKey && document.activeElement === panel.current)) {
        e.preventDefault();
        (e.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('locked');
      before?.focus({ preventScroll: true });
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </aside>
    </div>
  );
}

export function Field({ label, children, className, error, group }: { label: string; children: ReactNode; className?: string; error?: string; /** For a set of buttons: a label would name only the first one. */ group?: boolean }) {
  const inner = <><span>{label}</span>{children}{error && <span className="error small">{error}</span>}</>;
  const cls = `field ${className ?? ''}`;
  return group ? <div className={cls} role="group" aria-label={label}>{inner}</div> : <label className={cls}>{inner}</label>;
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="kv">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track"><span className="toggle-thumb" /></span>
      {label && <span>{label}</span>}
    </label>
  );
}

export function Timeline({ events }: { events: { label: string; status: string; at: string; note?: string; by?: string }[] }) {
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={i}>
          <span className="dot" />
          <div>
            <div className="row gap-sm"><Badge value={e.status} label={e.label} />{e.by && <span className="small muted">by {e.by}</span>}</div>
            <div className="small muted">{dateTime(e.at)}</div>
            {e.note && <div className="small">{e.note}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function VehicleLine({ v, small }: { v: Vehicle; small?: boolean }) {
  return (
    <div className="vehicle-line">
      {v.plateNumber && <span className="plate">{v.plateNumber}</span>}
      <span className={small ? 'small' : ''}>
        <strong>{v.brand} {v.model}</strong> <span className="muted">{v.variant}, {v.year}, {v.fuel}</span>
      </span>
    </div>
  );
}

/** File picker. The page uploads what is picked. */
export function FilePick({ label, accept, file, onPick, hint }: { label: string; accept: string; file?: string; onPick: (file: File) => void; hint?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`upload ${file ? 'done' : ''}`}>
      <Icon name={file ? 'check' : 'upload'} />
      <div className="grow">
        <div>{label}</div>
        <div className="small muted ellipsis">{file ?? hint ?? 'Photo, video or PDF'}</div>
      </div>
      <input ref={ref} type="file" accept={accept} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ''; }} />
      <button type="button" className="btn ghost small" onClick={() => ref.current?.click()}>{file ? 'Change' : 'Upload'}</button>
    </div>
  );
}

/** A small table. On a phone each row becomes a block, and every value carries its column name. */
export function TableWrap({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const names = [...el.current!.querySelectorAll('thead th')].map((th) => th.textContent ?? '');
    el.current!.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (names[i]) td.setAttribute('data-label', names[i]); }));
  });
  return <div className="datatable simple" ref={el}><div className="table-wrap">{children}</div></div>;
}
