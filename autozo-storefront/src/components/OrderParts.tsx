import { dateTime, FLOW_STEPS, inr } from '../lib';
import { link } from '../services/live';
import { Icon } from './Icon';
import type { Order } from '../types';

/** Pieces that the customer's order page and the owner's order drawer both show. */
export function Steps({ order }: { order: Order }) {
  return <div className="stepper">{FLOW_STEPS[order.flow].map((s, i) => <div key={s} className={`s ${i < order.step ? 'done' : i === order.step ? 'now' : ''}`}><i />{s}</div>)}</div>;
}

export function Bill({ order: o }: { order: Order }) {
  return (
    <div className="bill">
      {o.lines.map((l) => <div key={l.itemId} className={`bill-row ${l.exchange ? 'success' : ''}`}><span>{l.name}{l.qty > 1 ? ` × ${l.qty}` : ''}</span><span>{inr(l.price * l.qty)}</span></div>)}
      <div className="bill-row"><span>GST {o.taxPercent}%</span><span>{inr(o.tax)}</span></div>
      {o.deliveryFee > 0 && <div className="bill-row"><span>{o.flow === 'delivery' ? 'Delivery' : 'Visit charge'}</span><span>{inr(o.deliveryFee)}</span></div>}
      <div className="bill-row total"><span>Total</span><span>{inr(o.total)}</span></div>
    </div>
  );
}

export function Proofs({ order }: { order: Order }) {
  if (!order.proofs.length) return null;
  return (
    <div className="proof-grid">
      {order.proofs.map((p) => (
        <figure key={p.url ?? p.at} className="proof">
          {p.type === 'photo'
            ? <a className="ph" href={link(p.url)} target="_blank" rel="noreferrer"><img src={link(p.url)} alt={`${p.stage} the work`} loading="lazy" /></a>
            : <video className="ph" src={link(p.url)} controls preload="metadata" playsInline />}
          <figcaption className="cap"><strong>{p.stage === 'before' ? 'Before' : 'After'}, {p.type}</strong><span className="muted">{dateTime(p.at)}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

export function History({ order }: { order: Order }) {
  const steps = FLOW_STEPS[order.flow];
  return (
    <ol className="timeline">
      {[...order.timeline].reverse().map((t, i) => {
        const gone = t.note?.startsWith('Cancelled');
        return (
          <li key={i}>
            <span className="dot" />
            <div>
              <strong className="small">{gone ? 'Cancelled' : steps[t.step]}</strong>
              <span className="small muted">{dateTime(t.at)}</span>
              {t.note && <span className={gone ? 'small error' : 'small'}>{t.note}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Where the rider is now, on an OpenStreetMap frame. Shown only while the parcel is on the way. */
export function RiderMap({ order }: { order: Order }) {
  const p = order.riderAt; if (!p) return null;
  const d = 0.012;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${p.lng - d},${p.lat - d},${p.lng + d},${p.lat + d}&layer=mapnik&marker=${p.lat},${p.lng}`;
  return (
    <div className="stack" style={{ marginTop: 14 }}>
      <iframe className="rider-map" title="Where the rider is" src={src} loading="lazy" referrerPolicy="no-referrer" />
      <span className="small muted with-icon"><Icon name="pin" size={16} />Rider's place at {dateTime(p.at)}. <a className="link" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">Open in Maps</a></span>
    </div>
  );
}
