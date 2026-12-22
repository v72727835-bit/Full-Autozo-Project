import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb } from '../services/db';
import { setBankAutoUpdate, updateBank } from '../services/rider.service';
import { date, inr, isToday, shortDate } from '../lib';
import type { Settlement } from '../types';
import { Badge, Card, Drawer, Empty, Field, KV, PageHeader, Stat, Toggle } from '../components/ui';

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function EarningsPage() {
  const db = useDb();
  const p = db.rider!;
  const [open, setOpen] = useState<Settlement | null>(null);
  const [editBank, setEditBank] = useState(false);
  const pending = db.settlements.filter((s) => s.status === 'Pending');
  const settled = db.settlements.filter((s) => s.status === 'Settled');
  const sum = (l: Settlement[]) => l.reduce((s, x) => s + x.amount, 0);
  const delivered = db.jobs.filter((j) => j.status === 'Delivered');
  const today = delivered.filter((j) => j.deliveredAt && isToday(j.deliveredAt));
  const cod = delivered.filter((j) => j.paymentMethod === 'cod');

  return (
    <>
      <PageHeader title="Earnings & payouts" sub="You earn a fee for every delivered job. Fees are paid to your bank in the next payout." />
      <div className="stats">
        <Stat label="Earned today" value={inr(today.reduce((s, j) => s + j.fee, 0))} hint={`${today.length} deliveries`} tone="mint" />
        <Stat label="Pending payout" value={inr(sum(pending))} hint={pending[0] ? `due ${date(pending[0].dueOn)}` : 'nothing pending'} tone="amber" />
        <Stat label="Paid to bank" value={inr(sum(settled))} hint={`${settled.length} payouts`} tone="violet" />
        <Stat label="Cash collected (COD)" value={inr(cod.reduce((s, j) => s + j.codAmount, 0))} hint={`${cod.length} orders`} tone="blue" />
      </div>

      <Card title="Bank account" actions={<button className="btn ghost small" onClick={() => setEditBank(true)}>Change</button>}>
        <KV items={[
          ['Account holder', p.bank.holder],
          ['Bank', `${p.bank.bank} ••${p.bank.accountLast4}`],
          ['IFSC', p.bank.ifsc],
          ['Bank auto update', <Toggle key="t" checked={p.bank.autoUpdate} onChange={setBankAutoUpdate} label={p.bank.autoUpdate ? 'On: payouts go here automatically' : 'Off: Autozo pays after you confirm'} />],
        ]} />
      </Card>

      <Card title="Payouts">
        {!db.settlements.length && <Empty text="No payouts yet. They start after your first delivery." />}
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Payout</th><th>Date</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {db.settlements.map((s) => (
                <tr key={s.id} className="clickable" onClick={() => setOpen(s)}>
                  <td><strong>{s.id}</strong><div className="small muted">{s.jobIds.length ? `${s.jobIds.length} jobs` : 'older jobs'}</div></td>
                  <td className="small">{s.status === 'Settled' ? `Paid ${shortDate(s.settledAt!)}` : `Due ${shortDate(s.dueOn)}`}</td>
                  <td><Badge value={s.status} /></td>
                  <td className="num"><strong>{inr(s.amount)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">Amount is your delivery fees. Cash you collect on pay-on-delivery orders belongs to the order, not to your fee; how it is handed in is set by Autozo.</p>
      </Card>

      {open && (
        <Drawer open title={`Payout ${open.id}`} onClose={() => setOpen(null)}>
          <KV items={[
            ['Status', <Badge key="s" value={open.status} />],
            ['Amount', <strong key="a">{inr(open.amount)}</strong>],
            ['To', `${p.bank.bank} ••${p.bank.accountLast4}`],
            [open.status === 'Settled' ? 'Paid on' : 'Due on', date(open.settledAt ?? open.dueOn)],
            ...(open.reference ? [['Bank reference (UTR)', open.reference] as [string, string]] : []),
          ]} />
          <h4>Jobs in this payout</h4>
          {!open.jobIds.length && <Empty text="Older jobs (before this demo)." />}
          {open.jobIds.map((id) => {
            const j = db.jobs.find((x) => x.id === id);
            return j ? (
              <Link key={id} className="mini-card row between" to={`/jobs/${id}`} onClick={() => setOpen(null)}>
                <span><strong>{id}</strong><div className="small muted">{j.pickup.name} to {j.drop.area}, {j.tripKm} km</div></span>
                <span>{inr(j.fee)}</span>
              </Link>
            ) : null;
          })}
        </Drawer>
      )}
      {editBank && <BankDrawer onClose={() => setEditBank(false)} />}
    </>
  );
}

function BankDrawer({ onClose }: { onClose: () => void }) {
  const p = useDb().rider!;
  const [f, setF] = useState({ holder: p.bank.holder, bank: p.bank.bank, account: '', ifsc: p.bank.ifsc, autoUpdate: p.bank.autoUpdate });
  const [tried, setTried] = useState(false);
  const errs: string[] = [];
  if (f.holder.trim().length < 3) errs.push('Enter the account holder name');
  if (!/^\d{9,18}$/.test(f.account)) errs.push('Account number has 9 to 18 digits');
  if (!IFSC.test(f.ifsc)) errs.push('IFSC looks like SBIN0001234');
  return (
    <Drawer open title="Change bank account" onClose={onClose} footer={<div className="row gap"><button className="btn ghost" onClick={onClose}>Cancel</button><div className="grow" /><button className="btn primary" onClick={() => { setTried(true); if (!errs.length) { updateBank(f); onClose(); } }}>Save</button></div>}>
      <div className="form-grid" style={{ marginTop: 12 }}>
        <Field label="Account holder" className="full"><input className="input" value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })} /></Field>
        <Field label="Bank"><input className="input" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} /></Field>
        <Field label="IFSC"><input className="input" maxLength={11} value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} /></Field>
        <Field label="Account number" className="full"><input className="input" inputMode="numeric" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value.replace(/\D/g, '') })} /></Field>
        <div className="full"><Toggle checked={f.autoUpdate} onChange={(v) => setF({ ...f, autoUpdate: v })} label="Bank auto update: send payouts here automatically" /></div>
      </div>
      {tried && errs.length > 0 && <ul className="req-list" style={{ marginTop: 10 }}>{errs.map((e) => <li key={e}>{e}</li>)}</ul>}
      <p className="small muted">Autozo checks a new account before the next payout.</p>
    </Drawer>
  );
}
