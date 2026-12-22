import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDb } from '../services/db';
import { declineLead, demoCustomerBooks, sendQuote } from '../services/partner.service';
import { categoryName } from '../mocks/data';
import { dateTime, duration, inr, kindOf, timeAgo, timeLeft } from '../lib';
import type { CategoryId, Lead, PartSource, QuoteInput, StockStatus } from '../types';
import { Icon } from '../components/Icon';
import { Badge, Drawer, Empty, Field, KV, PageHeader, Tabs, VehicleLine } from '../components/ui';

type Tab = 'New' | 'Quoted' | 'Won' | 'Closed';
const CLOSED = ['Lost', 'Expired', 'Declined'];
const DECLINE_REASONS = ['Part not in stock', 'Too far for this job', 'Outside my working hours', 'Not my specialisation', 'Other'];

export function RequestsPage() {
  const db = useDb();
  const p = db.partner!;
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>('New');
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const openId = params.get('open');
  const open = db.leads.find((l) => l.id === openId);

  const inTab = (l: Lead, t: Tab) => (t === 'Closed' ? CLOSED.includes(l.status) : l.status === t);
  const rows = useMemo(
    () =>
      db.leads
        .filter((l) => inTab(l, tab) && (cat === 'all' || l.categoryId === cat))
        .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || (a.createdAt < b.createdAt ? 1 : -1)),
    [db.leads, tab, cat],
  );

  return (
    <>
      <PageHeader
        title="New requests"
        sub={`Customer inquiries in your categories within ${p.serviceRadiusKm} km. Quote fast: the customer compares all quotes side by side.`}
      />
      {p.verification !== 'Verified' && <div className="banner warn">Requests start after Autozo approves your business.</div>}
      <div className="toolbar">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={(['New', 'Quoted', 'Won', 'Closed'] as Tab[]).map((t) => ({ value: t, label: t === 'Closed' ? 'Lost or expired' : t, count: db.leads.filter((l) => inTab(l, t)).length }))}
        />
        {p.categories.length > 1 && (
          <select className="input" value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')}>
            <option value="all">All categories</option>
            {p.categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
          </select>
        )}
      </div>
      {!rows.length && <Empty text={tab === 'New' ? 'No new requests. Stay online to get them.' : 'Nothing here.'} />}
      <div className="cards">
        {rows.map((l) => (
          <button key={l.id} className={`item-card ${l.urgent && l.status === 'New' ? 'urgent' : ''}`} onClick={() => setParams({ open: l.id })}>
            <div className="row between">
              <span className="row gap-sm">
                {l.urgent && <Badge value="SOS" tone="red" />}
                <Badge value={l.status} />
                <span className="small muted">{categoryName(l.categoryId)}</span>
              </span>
              {l.status === 'New' ? <span className={`countdown ${l.urgent ? 'hot' : ''}`}>{timeLeft(l.expiresAt)}</span> : <span className="small muted">{timeAgo(l.createdAt)}</span>}
            </div>
            <strong>{l.items.join(' + ')}</strong>
            <VehicleLine v={l.vehicle} small />
            {l.note && <span className="small muted">“{l.note}”</span>}
            <div className="row between">
              <span className="small muted with-icon"><Icon name="pin" size={15} />{l.area}, {l.distanceKm} km</span>
              {l.quote ? <strong>{inr(l.quote.price + l.quote.deliveryFee)}</strong> : <span className="small muted">{l.otherQuotes} other quote{l.otherQuotes === 1 ? '' : 's'}</span>}
            </div>
          </button>
        ))}
      </div>
      {open && <LeadDrawer key={open.id} lead={open} onClose={() => setParams({})} />}
    </>
  );
}

function LeadDrawer({ lead: l, onClose }: { lead: Lead; onClose: () => void }) {
  const db = useDb();
  const kind = kindOf(l.categoryId);
  const isPart = l.categoryId === 'spare_parts' || l.categoryId === 'tyres' || (l.categoryId === 'battery' && /battery/i.test(l.items[0]));
  const fromCatalog = db.catalog.filter((c) => c.categoryId === l.categoryId && c.active && l.items.some((i) => i === c.name));
  const [q, setQ] = useState<QuoteInput>(() => {
    const c = fromCatalog[0];
    return {
      price: c?.price ?? 0,
      deliveryFee: isPart ? 0 : 0,
      etaMins: kind === 'towing' ? 30 : kind === 'document' ? 60 * 24 * 7 : c?.durationMins ?? 120,
      partSource: isPart ? c?.source ?? 'OEM' : undefined,
      partNumber: isPart ? c?.partNumber ?? '' : undefined,
      partBrand: isPart ? c?.brand ?? '' : undefined,
      stock: isPart ? (c?.stockQty === 0 ? 'out_of_stock' : 'in_stock') : undefined,
      stockQty: isPart ? c?.stockQty ?? 1 : undefined,
      warrantyMonths: c?.warrantyMonths ?? 0,
      note: '',
    };
  });
  const [tried, setTried] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState(DECLINE_REASONS[0]);
  const set = <K extends keyof QuoteInput>(k: K, v: QuoteInput[K]) => setQ((x) => ({ ...x, [k]: v }));

  const errors: string[] = [];
  if (!(q.price > 0)) errors.push('Enter your price');
  if (isPart && !q.partNumber?.trim()) errors.push('Enter the part number');
  if (isPart && !q.partBrand?.trim()) errors.push('Enter the part brand');
  if (isPart && q.stock === 'out_of_stock') errors.push('This part is out of stock. Mark it in stock or limited to quote, or decline.');

  const etaOptions =
    kind === 'towing' ? [15, 20, 30, 45, 60]
    : kind === 'document' ? [60 * 24, 60 * 24 * 3, 60 * 24 * 7, 60 * 24 * 10, 60 * 24 * 15]
    : [30, 60, 120, 240, 60 * 8, 60 * 24];

  const footer =
    l.status === 'New' ? (
      declining ? (
        <div className="row gap wrap">
          <select className="input grow" value={reason} onChange={(e) => setReason(e.target.value)}>
            {DECLINE_REASONS.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="btn ghost" onClick={() => setDeclining(false)}>Back</button>
          <button className="btn danger" onClick={() => { declineLead(l.id, reason); onClose(); }}>Decline</button>
        </div>
      ) : (
        <div className="row gap">
          <button className="btn ghost" onClick={() => setDeclining(true)}>Decline</button>
          <div className="grow" />
          <span className="small muted hide-sm">Customer pays {inr(q.price + q.deliveryFee)} + GST</span>
          <button className="btn primary" onClick={() => { setTried(true); if (!errors.length) { sendQuote(l.id, q); } }}>Send quote</button>
        </div>
      )
    ) : l.status === 'Quoted' ? (
      <div className="row gap">
        <span className="small muted grow">Waiting for the customer to choose.</span>
        <button className="btn ghost small" onClick={() => demoCustomerBooks(l.id)}>Demo: customer books it</button>
      </div>
    ) : l.status === 'Won' && l.orderId ? (
      <Link className="btn primary block" style={{ textAlign: 'center' }} to={`/orders?open=${l.orderId}`}>Open order {l.orderId}</Link>
    ) : undefined;

  return (
    <Drawer open title={`${l.urgent ? 'SOS: ' : ''}Request ${l.id}`} onClose={onClose} footer={footer}>
      <div className="row gap">
        <Badge value={l.status} />
        <span className="small muted">{categoryName(l.categoryId)}, {dateTime(l.createdAt)}</span>
        {l.status === 'New' && <span className={`countdown ${l.urgent ? 'hot' : ''}`}>{timeLeft(l.expiresAt)}</span>}
      </div>
      {l.urgent && l.status === 'New' && <div className="banner danger" style={{ marginTop: 12 }}>Vehicle is stopped on the road. Quote your arrival time; the customer sees live status once you accept.</div>}
      <div className="vehicle-hero">
        <VehicleLine v={l.vehicle} />
        <strong>{l.items.join(' + ')}</strong>
        {l.note && <span className="muted">“{l.note}”</span>}
        <span className="small muted with-icon"><Icon name="pin" size={15} />{l.area}, {l.pincode}, {l.distanceKm} km from you</span>
      </div>
      <KV items={[
        ['Customer', l.customerName],
        ['Other quotes', `${l.otherQuotes} so far`],
        ['Contact', 'Shown after the customer books and pays'],
        ['Category', categoryName(l.categoryId)],
      ]} />

      {l.status === 'New' && (
        <>
          <h4>Your quote</h4>
          {fromCatalog.length > 0 && (
            <Field label="Fill from my products & services">
              <select className="input" onChange={(e) => {
                const c = fromCatalog.find((x) => x.id === e.target.value);
                if (c) setQ((x) => ({ ...x, price: c.price, partSource: c.source ?? x.partSource, partNumber: c.partNumber ?? x.partNumber, partBrand: c.brand ?? x.partBrand, stockQty: c.stockQty ?? x.stockQty, stock: c.stockQty === 0 ? 'out_of_stock' : (c.stockQty ?? 10) < 3 ? 'limited' : 'in_stock', warrantyMonths: c.warrantyMonths, etaMins: c.durationMins ?? x.etaMins }));
              }}>
                {fromCatalog.map((c) => <option key={c.id} value={c.id}>{c.name}{c.source ? `, ${c.source}, ${c.partNumber}` : ''}, {inr(c.price)}</option>)}
              </select>
            </Field>
          )}
          <div className="form-grid" style={{ marginTop: 12 }}>
            {isPart && (
              <>
                <Field label="Part type" className="full">
                  <div className="seg">
                    {(['OEM', 'OES', 'Aftermarket'] as PartSource[]).map((s) => (
                      <button type="button" key={s} className={`seg-btn ${q.partSource === s ? 'active' : ''}`} onClick={() => set('partSource', s)}>{s}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Part number"><input className="input" value={q.partNumber} onChange={(e) => set('partNumber', e.target.value.toUpperCase())} /></Field>
                <Field label="Part brand"><input className="input" value={q.partBrand} onChange={(e) => set('partBrand', e.target.value)} /></Field>
                <Field label="Stock">
                  <div className="seg">
                    {(['in_stock', 'limited', 'out_of_stock'] as StockStatus[]).map((s) => (
                      <button type="button" key={s} className={`seg-btn ${q.stock === s ? 'active' : ''}`} onClick={() => set('stock', s)}>{s === 'in_stock' ? 'In stock' : s === 'limited' ? 'Limited' : 'Out'}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Quantity in stock"><input className="input" type="number" min={0} value={q.stockQty} onChange={(e) => set('stockQty', Number(e.target.value))} /></Field>
              </>
            )}
            <Field label={kind === 'document' ? 'Your fee (₹, before GST)' : 'Price (₹, before GST)'}><input className="input" type="number" min={0} value={q.price || ''} onChange={(e) => set('price', Number(e.target.value))} /></Field>
            {isPart && <Field label="Delivery fee (₹)"><input className="input" type="number" min={0} value={q.deliveryFee} onChange={(e) => set('deliveryFee', Number(e.target.value))} /></Field>}
            <Field label={kind === 'towing' ? 'I can reach in' : kind === 'document' ? 'Done in' : isPart ? 'Delivery in' : 'Time needed'}>
              <select className="input" value={q.etaMins} onChange={(e) => set('etaMins', Number(e.target.value))}>
                {[...new Set([q.etaMins, ...etaOptions])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{duration(m)}</option>)}
              </select>
            </Field>
            {kind !== 'towing' && (
              <Field label="Warranty">
                <select className="input" value={q.warrantyMonths} onChange={(e) => set('warrantyMonths', Number(e.target.value))}>
                  {[0, 1, 3, 6, 12, 24, 36].map((m) => <option key={m} value={m}>{m ? `${m} months` : 'No warranty'}</option>)}
                </select>
              </Field>
            )}
            <Field label="Note for the customer (optional)" className="full">
              <input className="input" value={q.note} onChange={(e) => set('note', e.target.value)} placeholder={kind === 'service' ? 'Includes labour and pickup' : kind === 'document' ? 'Bring original RC and ID proof' : ''} />
            </Field>
          </div>
          {tried && errors.length > 0 && <ul className="req-list" style={{ marginTop: 10 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </>
      )}

      {l.quote && (
        <>
          <h4>Quote you sent, {timeAgo(l.quote.sentAt)}</h4>
          <div className="mini-card">
            <div className="row between"><strong className="price">{inr(l.quote.price + l.quote.deliveryFee)}</strong><span className="small muted">+ GST</span></div>
            {l.quote.partSource && <span className="small">{l.quote.partSource}, {l.quote.partBrand}, <code>{l.quote.partNumber}</code></span>}
            {l.quote.stock && <span className="small"><Badge value={l.quote.stock} /> {l.quote.stockQty} pcs</span>}
            <span className="small muted">{duration(l.quote.etaMins)}, {l.quote.warrantyMonths ? `${l.quote.warrantyMonths} months warranty` : 'no warranty'}{l.quote.deliveryFee ? `, delivery ${inr(l.quote.deliveryFee)}` : ''}</span>
            {l.quote.note && <span className="small">“{l.quote.note}”</span>}
          </div>
          {l.status === 'Lost' && <p className="small muted">The customer booked another partner's quote.</p>}
        </>
      )}
      {l.status === 'Declined' && <p className="small muted">You declined: {l.declineReason}</p>}
      {l.status === 'Expired' && <p className="small muted">This request closed before you quoted.</p>}
    </Drawer>
  );
}
