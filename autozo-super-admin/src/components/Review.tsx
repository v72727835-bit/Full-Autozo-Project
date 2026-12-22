/** Checking papers and bank accounts, the same way for partners, riders and stores. */
import { useState } from 'react';
import { Badge, AskButton, KV } from './ui';
import { canEdit, save, useDb } from '../services/admin';
import { link } from '../services/live';
import type { BankAccount, Doc, PayeeKind } from '../types';

export function Papers({ kind, id, documents }: { kind: PayeeKind; id: string; documents: Doc[] }) {
  const may = canEdit(useDb(), kind === 'store' ? 'stores' : 'people');
  return (
    <div className="doc-list">
      {documents.map((d) => (
        <div key={d.id} className="mini-card">
          <div className="row between"><strong>{d.name}{!d.required && <span className="small muted"> (optional)</span>}</strong><Badge value={d.status} /></div>
          {d.url && <a className="link small" href={link(d.url)} target="_blank" rel="noreferrer">Open {d.file}</a>}
          {may && d.url && (d.status === 'Uploaded' || d.status === 'Verified') && (
            <div className="row gap wrap">
              {d.status === 'Uploaded' && <button className="btn primary small" onClick={() => void save('checkDocument', { kind, id, docId: d.id, ok: true })}>Correct</button>}
              <AskButton small label="Ask to upload again" ask="What is wrong with it? They see this." go="Send" min={3} onGo={(note) => save('checkDocument', { kind, id, docId: d.id, ok: false, note })} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function BankCheck({ kind, id, bank }: { kind: PayeeKind; id: string; bank: BankAccount }) {
  const db = useDb();
  const may = canEdit(db, 'money') || canEdit(db, kind === 'store' ? 'stores' : 'people');
  const [full, setFull] = useState('');
  if (!bank.accountLast4) return <p className="muted small">The bank account is not added yet.</p>;
  return (
    <>
      <KV items={[
        ['Account holder', bank.holder], ['Bank', `${bank.bank}, IFSC ${bank.ifsc}`], ['Account number', full || `Ends in ${bank.accountLast4}`],
        ['Checked', <Badge value={bank.verified ? 'Verified' : 'Pending'} />],
      ]} />
      {may && (
        <div className="row gap wrap">
          {!full && <AskButton small label="Show the full number" ask="Why do you need it? This is saved in the activity log." go="Show" onGo={async (reason) => { const r = await save<{ account: string }>('revealBank', { kind, id, reason }); if (r.ok) setFull(r.result.account); return r; }} />}
          {!bank.verified ? <button className="btn primary small" onClick={() => void save('verifyBank', { kind, id, ok: true }, 'Bank account approved')}>Matches the cheque, approve</button> : <button className="btn ghost small" onClick={() => void save('verifyBank', { kind, id, ok: false }, 'They are asked to correct it')}>Not correct any more</button>}
        </div>
      )}
      <p className="small muted">Payouts can be marked paid only after the bank account is approved.</p>
    </>
  );
}
