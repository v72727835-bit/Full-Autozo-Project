import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { date, dateTime, inr, isDone, stepLabel, toneForOrder } from '../../lib';
import { link, toast } from '../../services/live';
import { payNow, sendOtp, uploadDoc, uploadFor, useShop, verifyOtp } from '../../services/shop';
import { Chat } from '../../components/Chat';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { Bill, History, Proofs, RiderMap, Steps } from '../../components/OrderParts';
import { OtpLogin } from '../../components/OtpLogin';
import { Badge, Card, Drawer, Field, FilePick, PageHeader } from '../../components/ui';
import type { Order, Store } from '../../types';

export function OrderTrackPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { shop, store, customer, orders, complaints, conversations } = useShop();
  const status = shop.live.useStatus();
  const o = orders.find((x) => x.id === id);
  const [panel, setPanel] = useState<'' | 'invoice' | 'help' | 'cancel' | 'chat'>('');
  const [chatId, setChatId] = useState('');
  const waiting = !!o && o.payment === 'online' && !o.paid && !o.cancelled;
  usePaymentCheck(waiting && !!o?.payUrl, () => shop.live.send('checkPayment', { orderId: id }, undefined, true));

  if (status === 'loading') return <Card><div className="empty">Loading your order…</div></Card>;
  if (!customer) return <><PageHeader title={`Order #${id}`} sub="Log in with the number you ordered with." /><Card className="narrow"><OtpLogin send={(p) => sendOtp(shop, p)} verify={(p, c) => verifyOtp(shop, p, c)} /></Card></>;
  if (!o) return <Card><div className="empty">Order not found. <Link className="link" to={`/s/${store.slug}/orders`}>My orders</Link></div></Card>;

  const done = isDone(o);
  const chat = conversations.find((c) => c.id === chatId);
  const complaint = complaints.find((c) => c.orderId === o.id);
  const openChat = async () => { const r = await shop.live.send<{ id: string }>('openChat', { orderId: o.id }); if (r.ok) { setChatId(r.result.id); setPanel('chat'); } };
  const mayCancel = !done && o.step <= 1;

  return (
    <>
      {waiting ? (
        <div className="banner warn"><span className="grow">This order is not paid yet. {store.name} starts after the payment of {inr(o.total)}.</span><button className="btn primary" onClick={() => void payNow(shop, o.id)}>Pay {inr(o.total)}</button></div>
      ) : params.get('new') && !done && <div className="banner ok">{o.payment === 'online' ? `${inr(o.total)} received by ${o.paidTo}. ` : ''}{store.name} has your {o.flow === 'delivery' ? 'order' : 'booking'}.</div>}
      <PageHeader title={`Order #${o.id}`} sub={dateTime(o.createdAt)} actions={waiting ? <Badge value="Pending" label="Payment pending" /> : <Badge value={stepLabel(o)} tone={toneForOrder(o)} />} />

      <Card>
        <Steps order={o} />
        {o.deliveryOtp && !waiting && !done && (
          <div className="action-box otp-box">
            <span className="big-otp">{o.deliveryOtp}</span>
            <span className="small muted">Delivery OTP. Tell it to the rider only when the parcel is in your hands.</span>
          </div>
        )}
        {o.rider && !done && (
          <div className="mini-card row between" style={{ marginTop: 12 }}>
            <div><strong>{o.rider.name}</strong><div className="small muted">{o.rider.paidBy === 'business' ? `${store.name}'s rider` : 'Verified rider for this store'}</div></div>
            <a className="btn ghost small" href={`tel:${o.rider.phone}`}>Call</a>
          </div>
        )}
        <RiderMap order={o} />
        {o.slot && <div className="small muted" style={{ marginTop: 8 }}>Time: {o.slot}</div>}
        <div className="row gap wrap" style={{ marginTop: 14 }}>
          <button className="btn ghost" onClick={() => void openChat()}><Icon name="chat" size={18} />Message {store.name}</button>
          <a className="btn ghost" href={`tel:${store.carePhone.replace(/\s/g, '')}`}>Call the store</a>
          {!complaint && <button className="btn ghost" onClick={() => setPanel('help')}>Report a problem</button>}
          {mayCancel && <button className="btn danger" onClick={() => setPanel('cancel')}>Cancel order</button>}
        </div>
      </Card>

      {done && !o.cancelled && <RateCard order={o} />}
      {o.refund && <Card title="Refund" actions={<Badge value={o.refund.status} />}><p>{o.refund.status === 'Refunded' ? `${inr(o.refund.amount)} is on its way to the account you paid from. Banks usually take 5 to 7 working days.` : o.refund.status === 'Rejected' ? `The refund was not approved. ${o.refund.note ?? ''}` : `${store.name} is checking your refund of ${inr(o.refund.amount)}.`}</p>{o.refund.reference && <p className="small muted">Refund number {o.refund.reference}</p>}</Card>}
      {complaint && (
        <Card title="Your complaint" actions={<Badge value={complaint.status} />}>
          <p><strong>{complaint.reason}.</strong> {complaint.details}</p>
          {complaint.updates.slice(1).map((u, i) => <div key={i} className="mini-card"><span>{u.note}</span><span className="small muted">{u.by === 'partner' ? store.name : 'änshpäth support'}, {dateTime(u.at)}{u.url && <>, <a className="link" href={link(u.url)} target="_blank" rel="noreferrer">see file</a></>}</span></div>)}
        </Card>
      )}
      {o.docs.length > 0 && <DocsCard order={o} />}
      {o.flow === 'service' && store.categories.includes('washing') && (
        <Card title="Before and after">{o.proofs.length ? <Proofs order={o} /> : <div className="empty">{store.name} adds photos{store.washProof === 'photo_video' ? ' and a video' : ''} of your vehicle before and after the wash.</div>}</Card>
      )}

      <div className="grid-2">
        <Card title="Bill" actions={!waiting && !o.cancelled && <button className="btn ghost small" onClick={() => setPanel(panel === 'invoice' ? '' : 'invoice')}>{panel === 'invoice' ? 'Hide invoice' : 'Tax invoice'}</button>}>
          <Bill order={o} />
          <p className="small muted" style={{ marginTop: 10 }}>{o.payment === 'online' ? (o.paid ? `Paid online to ${o.paidTo}` : 'Not paid yet') : o.paidTo}</p>
        </Card>
        <Card title="Updates"><History order={o} /></Card>
      </div>
      {panel === 'invoice' && <><Invoice store={store} order={o} /><button className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => window.print()}>Print or save as PDF</button></>}

      {panel === 'chat' && chat && (
        <Drawer open title={store.name} onClose={() => setPanel('')}>
          <div className="stack">
            <Chat chat={chat} hello={`Ask ${store.name} anything about order ${o.id}.`} onRead={() => void shop.live.send('markConversationRead', { id: chat.id }, undefined, true)} onSend={(text) => shop.live.send('sendMessage', { id: chat.id, text })} />
          </div>
        </Drawer>
      )}
      {panel === 'help' && <ProblemDrawer order={o} onClose={() => setPanel('')} />}
      {panel === 'cancel' && <CancelDrawer order={o} onClose={() => setPanel('')} />}
    </>
  );
}

/** Asks the gateway about the payment: at once, then less and less often while the page is open. */
function usePaymentCheck(on: boolean, check: () => Promise<unknown>) {
  const run = useRef(check); run.current = check;
  useEffect(() => {
    if (!on) return;
    let wait = 4000; let t: number;
    const go = async () => { if (document.visibilityState === 'visible') await run.current(); t = window.setTimeout(go, wait); wait = Math.min(wait * 1.5, 60_000); };
    void go();
    return () => clearTimeout(t);
  }, [on]);
}

function RateCard({ order: o }: { order: Order }) {
  const { shop, store } = useShop();
  return (
    <Card title={o.rating ? `You rated ${store.name}` : `How was ${store.name}?`}>
      <div className="stars" role="group" aria-label="Stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={n <= (o.rating ?? 0) ? 'on' : ''} disabled={!!o.rating} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => void shop.live.send('rateOrder', { orderId: o.id, stars: n })}><Icon name="star" size={30} bold={n <= (o.rating ?? 0)} /></button>
        ))}
      </div>
    </Card>
  );
}

function CancelDrawer({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const { shop, store } = useShop();
  const [reason, setReason] = useState('');
  return (
    <Drawer open title="Cancel this order?" onClose={onClose} footer={
      <div className="row gap"><button className="btn danger grow" disabled={!reason} onClick={async () => { if ((await shop.live.send('cancelOrder', { orderId: o.id, reason })).ok) onClose(); }}>Cancel order</button><button className="btn ghost" onClick={onClose}>Keep it</button></div>
    }>
      <div className="stack">
        <p>{o.paid && o.payment === 'online' ? `You paid ${inr(o.total)} online. ${store.name} gets a refund request, and you can follow it on this page.` : 'You have not paid anything yet, so nothing is charged.'}</p>
        <div className="choice-grid">{['I ordered by mistake', 'It takes too long', 'I found it elsewhere', 'Something else'].map((r) => <button key={r} className={`choice ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>)}</div>
      </div>
    </Drawer>
  );
}

function ProblemDrawer({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const { shop, store } = useShop();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [photo, setPhoto] = useState<File>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const f = photo ? await uploadFor(shop, photo) : undefined;
    if (!photo || f) { const r = await shop.live.send('raiseComplaint', { orderId: o.id, reason, details: details.trim(), photoId: f?.id }); if (r.ok) { toast(`${store.name} has your complaint.`, 'ok'); onClose(); } }
    setBusy(false);
  };
  return (
    <Drawer open title="Report a problem" onClose={onClose} footer={<button className="btn primary block" disabled={busy || !reason || details.trim().length < 5} onClick={() => void submit()}>{busy ? 'Sending…' : `Send to ${store.name}`}</button>}>
      <div className="stack">
        <Field label="What went wrong?">
          <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Pick one</option>
            {['Wrong item', 'Damaged or not working', 'Work not done well', 'Late', 'Charged too much', 'Something else'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Tell the store what happened"><textarea className="input" rows={4} value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        <FilePick label="Photo (optional)" accept="image/*" file={photo?.name} onPick={setPhoto} />
      </div>
    </Drawer>
  );
}

function DocsCard({ order }: { order: Order }) {
  const { shop, store } = useShop();
  const missing = order.docs.filter((d) => d.status === 'Missing').length;
  return (
    <Card title="Documents" actions={missing ? <Badge value="Missing" label={`${missing} to upload`} /> : <Badge value={order.step ? 'Verified' : 'Uploaded'} label={order.step ? `Checked by ${store.name}` : 'All uploaded'} />}>
      <div className="stack">
        {order.docs.map((d) => d.status === 'Verified' || order.cancelled
          ? <div key={d.name} className="upload done"><Icon name="check" bold /><div className="grow"><div>{d.name}</div><div className="small muted">{d.file}</div></div></div>
          : <FilePick key={d.name} label={d.name} accept="image/*,application/pdf" file={d.file} onPick={(f) => void uploadDoc(shop, order.id, d.name, f)} hint="Photo or PDF" />)}
      </div>
    </Card>
  );
}

function Invoice({ store, order }: { store: Store; order: Order }) {
  const half = Math.round(order.tax / 2);
  return (
    <div className="invoice">
      <div className="row between">
        <div className="row gap"><Logo store={store} /><div><strong>{store.name}</strong><div className="muted">{store.address}, {store.city} {store.pincode}</div></div></div>
        <div className="right"><strong>{store.gstin ? 'Tax invoice' : 'Bill'}</strong><div className="muted">#{order.id}, {date(order.createdAt)}</div></div>
      </div>
      <div className="muted">{store.gstin ? `GSTIN ${store.gstin}. ` : ''}Bill to {order.customer.name}, {order.customer.address || order.area}</div>
      <table>
        <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {order.lines.map((l) => <tr key={l.itemId}><td>{l.name}</td><td className="num">{l.qty}</td><td className="num">{inr(l.price * l.qty)}</td></tr>)}
          <tr><td>CGST {order.taxPercent / 2}%</td><td /><td className="num">{inr(half)}</td></tr>
          <tr><td>SGST {order.taxPercent / 2}%</td><td /><td className="num">{inr(order.tax - half)}</td></tr>
          {order.deliveryFee > 0 && <tr><td>{order.flow === 'delivery' ? 'Delivery' : 'Visit charge'}</td><td /><td className="num">{inr(order.deliveryFee)}</td></tr>}
          <tr><td><strong>Total</strong></td><td /><td className="num"><strong>{inr(order.total)}</strong></td></tr>
        </tbody>
      </table>
      <div className="muted">{order.payment === 'online' ? `Paid online through ${order.gateway}` : 'Payment: cash or UPI to the store'}. Powered by änshpäth</div>
    </div>
  );
}
