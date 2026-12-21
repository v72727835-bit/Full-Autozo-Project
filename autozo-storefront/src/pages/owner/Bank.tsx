import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { dateTime } from '../../lib';
import { useDb } from '../../services/db';
import { saveBank, storeBySlug, updateStore } from '../../services/store.service';
import { Card, Field, KV, PageHeader, Toggle } from '../../components/ui';

export function BankPage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const b = store.bank;
  const [editing, setEditing] = useState(false);
  const [holder, setHolder] = useState(b.holder);
  const [bank, setBank] = useState(b.bank);
  const [acct, setAcct] = useState('');
  const [ifsc, setIfsc] = useState(b.ifsc);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = () => {
    const digits = acct.replace(/\D/g, '');
    if (digits.length < 9) return setMsg({ ok: false, text: 'Enter the full account number' });
    const e = saveBank(store, { ...b, holder, bank, accountLast4: digits.slice(-4), ifsc });
    if (e) return setMsg({ ok: false, text: e });
    setEditing(false); setAcct('');
    setMsg({ ok: true, text: b.autoUpdate && store.gatewayConnected
      ? `Saved. Your ${store.gateway} settlement account was updated too, so the next payout goes to this account.`
      : `Saved here. Auto update is off, so also change the settlement account in your ${store.gateway} dashboard.` });
  };

  return (
    <>
      <PageHeader title="Bank account" sub={`Where ${store.gateway} sends your money.`} />
      <div className="grid-2">
        <Card title="Payout account" actions={!editing && <button className="btn ghost small" onClick={() => { setEditing(true); setMsg(null); }}>Change bank</button>}>
          {!editing ? (
            <KV items={[
              ['Account holder', b.holder],
              ['Bank', b.bank],
              ['Account', `••••${b.accountLast4}`],
              ['IFSC', b.ifsc],
              ['Last changed', b.updatedAt ? dateTime(b.updatedAt) : '—'],
              ['Gateway', `${store.gateway}${store.gatewayConnected ? '' : ' (not connected)'}`],
            ]} />
          ) : (
            <div className="stack">
              <Field label="Account holder"><input className="input" value={holder} onChange={(e) => setHolder(e.target.value)} /></Field>
              <Field label="Bank name"><input className="input" value={bank} onChange={(e) => setBank(e.target.value)} /></Field>
              <Field label="Account number"><input className="input" inputMode="numeric" value={acct} onChange={(e) => setAcct(e.target.value)} /></Field>
              <Field label="IFSC"><input className="input upper" maxLength={11} value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} /></Field>
              <div className="row gap"><button className="btn primary" onClick={save}>Save bank</button><button className="btn ghost" onClick={() => setEditing(false)}>Cancel</button></div>
            </div>
          )}
          {msg && <div className={msg.ok ? 'success' : 'error'} style={{ marginTop: 10 }}>{msg.text}</div>}
        </Card>
        <Card title="Bank auto update">
          <div className="stack">
            <Toggle checked={b.autoUpdate} onChange={(v) => { updateStore(store.id, { bank: { ...b, autoUpdate: v } }); setMsg(null); }} label={b.autoUpdate ? 'On' : 'Off'} />
            <span className="small muted">
              {b.autoUpdate
                ? `When you change your bank here, Autozo updates the settlement account at ${store.gateway} for you. No second form.`
                : `When you change your bank here, you also have to change it in the ${store.gateway} dashboard yourself.`}
            </span>
            <div className="notice">For safety the real panel asks for an OTP on the owner's number before a bank change is saved.</div>
          </div>
        </Card>
      </div>
    </>
  );
}
