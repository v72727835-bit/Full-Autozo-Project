import { FormEvent, useState } from 'react';
import { inr } from '../../lib';
import { canEdit, save, useOwner } from '../../services/owner';
import { OnlyLook } from '../../components/OwnerLayout';
import { Badge, Card, Field, PageHeader, Toggle } from '../../components/ui';
import type { Gateway } from '../../types';

const GATEWAYS: { id: Gateway; where: string }[] = [
  { id: 'Razorpay', where: 'Razorpay dashboard, Account & Settings, API keys' },
  { id: 'Cashfree', where: 'Cashfree dashboard, Developers, API keys' },
];
const RATES = [0, 5, 12, 18, 28, 40];

export function PaymentsTaxPage() {
  const db = useOwner();
  const { store } = db;
  const may = canEdit(db, 'money');
  const own = store.gatewayMode === 'own';
  const [gateway, setGateway] = useState<Gateway>(store.gateway || 'Razorpay');
  const [keyId, setKeyId] = useState('');
  const [secret, setSecret] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [gstin, setGstin] = useState(store.gstin);
  const [pan, setPan] = useState(store.pan ?? '');
  const [rate, setRate] = useState(store.taxPercent);
  const connect = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    const r = await save('connectGateway', { gateway, keyId: keyId.trim(), secret: secret.trim() }, `${gateway} accepted your keys. Customers can pay online now.`);
    setBusy(false); if (r.ok) { setEditing(false); setKeyId(''); setSecret(''); }
  };
  return (
    <>
      <PageHeader title="Payment gateway & tax" sub="Customers pay into your own gateway account, and every bill carries your own GSTIN." />
      {!may && <OnlyLook />}
      <div className="grid-2">
        <Card title="Online payment" actions={<Badge value={store.onlineReady ? 'Connected' : 'Missing'} label={store.onlineReady ? 'Working' : 'Not connected'} />}>
          <div className="stack">
            {store.sharedGateway && store.sharedAllowed && (
              <div className="choice-grid">
                <button className={`choice ${own ? 'on' : ''}`} aria-pressed={own} disabled={!may} onClick={() => void save('setGatewayMode', { mode: 'own' })}>My own account<small>Money comes straight to you from Razorpay or Cashfree</small></button>
                <button className={`choice ${own ? '' : 'on'}`} aria-pressed={!own} disabled={!may} onClick={() => void save('setGatewayMode', { mode: 'autozo' })}>änshpäth account<small>We collect on {store.sharedGateway} and pay your bank after the order closes</small></button>
              </div>
            )}
            {own && (store.gatewayConnected && !editing ? (
              <div className="mini-card row between"><div><strong>{store.gateway}</strong><div className="small muted">Key {store.gatewayKeyId}</div></div>{may && <button className="btn ghost small" onClick={() => setEditing(true)}>Change</button>}</div>
            ) : may && (
              <form className="stack" onSubmit={connect}>
                <div className="choice-grid">{GATEWAYS.map((g) => <button key={g.id} type="button" aria-pressed={gateway === g.id} className={`choice ${gateway === g.id ? 'on' : ''}`} onClick={() => setGateway(g.id)}>{g.id}</button>)}</div>
                <Field label={gateway === 'Razorpay' ? 'Key id' : 'App id'}><input className="input" autoComplete="off" spellCheck={false} value={keyId} onChange={(e) => setKeyId(e.target.value)} /></Field>
                <Field label={gateway === 'Razorpay' ? 'Key secret' : 'Secret key'}><input className="input" type="password" autoComplete="new-password" value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>
                <span className="small muted">Find both in {GATEWAYS.find((g) => g.id === gateway)!.where}. We check them with {gateway} and keep the secret locked on the server.</span>
                <div className="row gap"><button className="btn primary" disabled={busy || keyId.trim().length < 8 || secret.trim().length < 8}>{busy ? 'Checking the keys…' : `Connect ${gateway}`}</button>{editing && <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Keep current</button>}</div>
              </form>
            ))}
            <Toggle checked={store.codEnabled} onChange={(v) => { if (may) void save('setCod', { on: v }, ''); }} label="Also take cash on delivery, or payment after the work" />
          </div>
        </Card>
        <Card title="Your tax">
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void save('saveTax', { gstin: gstin.trim(), pan: pan.trim(), taxPercent: rate }, 'Saved. New bills use this tax.'); }}>
            <div className="form-grid">
              <Field label="GSTIN"><input className="input upper" maxLength={15} disabled={!may} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="09ABCDE1234F1Z5" /></Field>
              <Field label="PAN"><input className="input upper" maxLength={10} disabled={!may} value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} placeholder="ABCDE1234F" /></Field>
            </div>
            <div className="field"><span>GST rate on your bills</span><div className="seg">{RATES.map((r) => <button key={r} type="button" disabled={!may} aria-pressed={rate === r} className={`seg-btn ${rate === r ? 'active' : ''}`} onClick={() => setRate(r)}>{r}%</button>)}</div></div>
            <div className="bill quote">
              <span className="small muted">On items worth {inr(1000)}</span>
              <div className="bill-row"><span>CGST {rate / 2}%</span><span>{inr(rate * 5)}</span></div>
              <div className="bill-row"><span>SGST {rate / 2}%</span><span>{inr(rate * 5)}</span></div>
              <div className="bill-row total"><span>Customer pays</span><span>{inr(1000 + rate * 10)}</span></div>
            </div>
            {may && <button className="btn primary" style={{ alignSelf: 'flex-start' }}>Save tax</button>}
          </form>
        </Card>
      </div>
    </>
  );
}
