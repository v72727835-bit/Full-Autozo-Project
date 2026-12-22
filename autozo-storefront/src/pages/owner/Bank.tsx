import { FormEvent, useState } from 'react';
import { dateTime } from '../../lib';
import { canEdit, save, useOwner } from '../../services/owner';
import { OnlyLook } from '../../components/OwnerLayout';
import { Badge, Card, Field, KV, PageHeader } from '../../components/ui';

export function BankPage() {
  const db = useOwner();
  const { store } = db;
  const b = store.bank;
  const may = canEdit(db, 'money');
  const has = !!b.accountLast4;
  const [editing, setEditing] = useState(!has);
  const [f, setF] = useState({ holder: b.holder || store.owner, bank: b.bank, account: '', again: '', ifsc: b.ifsc });
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const same = f.account === f.again;
  const submit = async (e: FormEvent) => { e.preventDefault(); if ((await save('saveBank', { holder: f.holder, bank: f.bank, account: f.account, ifsc: f.ifsc, autoUpdate: true }, 'Saved. Our team checks the new account before the next payout.')).ok) { setEditing(false); set({ account: '', again: '' }); } };
  return (
    <>
      <PageHeader title="Bank account" sub="Where änshpäth sends your payouts, with a real bank reference for each one." />
      {!may && <OnlyLook />}
      <div className="grid-2">
        <Card title="Payout account" actions={has && !editing && may && <button className="btn ghost small" onClick={() => setEditing(true)}>Change bank</button>}>
          {!editing || !may ? (
            <KV items={[['Account holder', b.holder || 'Not added'], ['Bank', b.bank || 'Not added'], ['Account', has ? `ends in ${b.accountLast4}` : 'Not added'], ['IFSC', b.ifsc || 'Not added'], ['Check', <Badge value={b.verified ? 'Verified' : 'Pending'} label={b.verified ? 'Checked by our team' : 'Not checked yet'} />], ...(b.updatedAt ? [['Last changed', dateTime(b.updatedAt)] as [string, string]] : [])]} />
          ) : (
            <form className="stack" onSubmit={submit}>
              <Field label="Account holder, as in the passbook"><input className="input" value={f.holder} onChange={(e) => set({ holder: e.target.value })} /></Field>
              <Field label="Bank name"><input className="input" value={f.bank} onChange={(e) => set({ bank: e.target.value })} /></Field>
              <Field label="Account number"><input className="input" inputMode="numeric" autoComplete="off" maxLength={18} value={f.account} onChange={(e) => set({ account: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Account number again" error={f.again && !same ? 'The two numbers are not the same' : undefined}><input className="input" inputMode="numeric" autoComplete="off" maxLength={18} value={f.again} onChange={(e) => set({ again: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="IFSC"><input className="input upper" maxLength={11} value={f.ifsc} onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })} placeholder="SBIN0001234" /></Field>
              <div className="row gap"><button className="btn primary" disabled={f.account.length < 9 || !same || f.ifsc.length !== 11}>Save bank</button>{has && <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>}</div>
            </form>
          )}
        </Card>
        <Card title="Which money comes here?">
          <div className="stack">
            {store.gatewayMode === 'own'
              ? <p>Online payments go straight into your own {store.gateway || 'gateway'} account. {store.gateway || 'The gateway'} settles them to the bank account saved in its own dashboard. If you change your bank, change it there as well.</p>
              : <p>Online payments are collected in the änshpäth gateway account. After an order closes, the amount minus our commission is sent to this bank account.</p>}
            <p className="muted small">Your full account number is kept locked. Nobody sees it in a list, and we message you whenever the bank account changes.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
