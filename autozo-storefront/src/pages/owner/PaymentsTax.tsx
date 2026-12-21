import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { inr } from '../../lib';
import { useDb } from '../../services/db';
import { connectGateway, GATEWAYS, saveTax, storeBySlug, TAX_RATES, updateStore } from '../../services/store.service';
import { Badge, Card, Field, PageHeader, Toggle } from '../../components/ui';
import type { Gateway } from '../../types';

export function PaymentsTaxPage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const [gateway, setGateway] = useState<Gateway>(store.gateway);
  const [keyId, setKeyId] = useState('');
  const [secret, setSecret] = useState('');
  const [gwMsg, setGwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState(!store.gatewayConnected);
  const [gstin, setGstin] = useState(store.gstin);
  const [rate, setRate] = useState(store.taxPercent);
  const [taxMsg, setTaxMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sample = 1000;

  const connect = () => {
    const e = connectGateway(store, gateway, keyId, secret);
    if (e) return setGwMsg({ ok: false, text: e });
    setGwMsg({ ok: true, text: `${gateway} connected. Customer payments now go straight to your ${gateway} account.` });
    setEditing(false); setKeyId(''); setSecret('');
  };

  return (
    <>
      <PageHeader title="Payment gateway & tax" sub="Customers pay into your own gateway account, and every bill carries your own GSTIN and tax rate." />
      <div className="grid-2">
        <Card title="Your payment gateway" actions={<Badge value={store.gatewayConnected ? 'Connected' : 'Missing'} label={store.gatewayConnected ? 'Connected' : 'Not connected'} />}>
          {!editing ? (
            <div className="stack">
              <div className="mini-card">
                <strong>{store.gateway}</strong>
                <span className="small muted">Key {store.gatewayKeyId}</span>
                <span className="small">UPI, cards and net banking. Money settles from {store.gateway} to your bank, {store.bank.bank} ••{store.bank.accountLast4}.</span>
              </div>
              <button className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setEditing(true); setGwMsg(null); }}>Change gateway or keys</button>
            </div>
          ) : (
            <div className="stack">
              <Field label="Gateway">
                <div className="choice-grid">
                  {GATEWAYS.map((g) => <button key={g} type="button" className={`choice ${gateway === g ? 'on' : ''}`} onClick={() => setGateway(g)}>{g}</button>)}
                </div>
              </Field>
              <Field label={`${gateway} key id`}><input className="input" value={keyId} onChange={(e) => setKeyId(e.target.value)} placeholder="From your gateway dashboard" /></Field>
              <Field label={`${gateway} key secret`}><input className="input" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Kept encrypted on the server" /></Field>
              <span className="small muted">Demo: any key of 8 or more characters connects. The live panel checks the keys with {gateway}; the secret never stays in the browser.</span>
              <div className="row gap">
                <button className="btn primary" onClick={connect}>Connect {gateway}</button>
                {store.gatewayConnected && <button className="btn ghost" onClick={() => setEditing(false)}>Keep current</button>}
              </div>
            </div>
          )}
          {gwMsg && <div className={gwMsg.ok ? 'success' : 'error'} style={{ marginTop: 10 }}>{gwMsg.text}</div>}
          <div style={{ marginTop: 14 }}>
            <Toggle checked={store.codEnabled} onChange={(v) => updateStore(store.id, { codEnabled: v })} label="Also take cash on delivery / pay after the work" />
          </div>
        </Card>

        <Card title="Your tax">
          <div className="stack">
            <Field label="GSTIN"><input className="input upper" maxLength={15} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="09ABCDE1234F1Z5" /></Field>
            <Field label="GST rate on your bills">
              <div className="seg">
                {TAX_RATES.map((r) => <button key={r} className={`seg-btn ${rate === r ? 'active' : ''}`} onClick={() => setRate(r)}>{r}%</button>)}
              </div>
            </Field>
            <div className="mini-card">
              <span className="small muted">On a {inr(sample)} bill</span>
              <div className="bill-row small"><span>CGST {rate / 2}%</span><span>{inr((sample * rate) / 200)}</span></div>
              <div className="bill-row small"><span>SGST {rate / 2}%</span><span>{inr((sample * rate) / 200)}</span></div>
              <div className="bill-row"><strong>Customer pays</strong><strong>{inr(sample + (sample * rate) / 100)}</strong></div>
            </div>
            <div className="row gap">
              <button className="btn primary" onClick={() => { const e = saveTax(store, gstin, rate); setTaxMsg(e ? { ok: false, text: e } : { ok: true, text: 'Saved. New bills use this tax.' }); }}>Save tax</button>
              {taxMsg && <span className={taxMsg.ok ? 'success' : 'error'}>{taxMsg.text}</span>}
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
