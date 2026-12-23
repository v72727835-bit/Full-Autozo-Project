import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dateTime } from '../../lib';
import { link, toast } from '../../services/live';
import { save, saveWithFile, useOwner } from '../../services/owner';
import { Icon } from '../../components/Icon';
import { STORE_STATUS } from '../../components/OwnerLayout';
import { Badge, Card, Field, FilePick, PageHeader, TableWrap } from '../../components/ui';

const WHERE: Record<string, string> = { profile: 'branding', items: 'catalogue', tax: 'payments', bank: 'bank', payment: 'payments' };
const ACTION: Record<string, string> = {
  'store.data_opened': 'Opened your store data', 'bank.change': 'Changed the bank account', 'gateway.connect': 'Connected a payment gateway', 'gateway.mode': 'Changed how online money is collected', 'staff.add': 'Added staff', 'staff.change': 'Changed staff',
  'domain.set': 'Changed the web address', 'store.submit': 'Sent the store for approval', 'store.terms': 'Changed commission or gateway terms', 'store.Live': 'Approved the store', 'store.Paused': 'Paused the store', 'store.Setup': 'Sent the store back for changes', 'due.paid': 'Marked a due as paid', 'store.add': 'Opened the store', 'document.check': 'Checked a document', 'bank.check': 'Checked the bank account', 'bank.reveal': 'Read the full bank account number',
};

/** Rule 5: papers are checked before a store goes live. Rule 29: the owner sees every time someone opens the store's private data. */
export function SetupPage() {
  const { store, accessLog } = useOwner();
  const base = `/owner/${store.slug}`;
  const left = store.checklist.filter((c) => !c.ok);
  const [domain, setDomain] = useState(store.domain ?? '');
  const say = store.status === 'Setup' ? 'Fill in every step, then send your store for approval.' : store.status === 'Review' ? 'Our team is checking your papers. You get a message when the store is live.' : store.status === 'Live' ? 'Your store is live and takes orders.' : 'Your store is paused. Customers can look but not order.';
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast('Copied.', 'ok'), () => undefined);
  return (
    <>
      <PageHeader title="Approval & web address" sub={say} actions={
        store.status === 'Setup' ? <button className="btn primary" disabled={left.length > 0} onClick={() => void save('submitForApproval', {}, 'Sent. We will check it and message you.')}>Send for approval</button>
        : store.status === 'Live' ? <button className="btn danger" onClick={() => { if (window.confirm('Pause the store? Customers cannot order until you open it again.')) void save('setPaused', { on: true }, 'Paused.'); }}>Pause store</button>
        : store.status === 'Paused' && !store.reviewNote ? <button className="btn primary" onClick={() => void save('setPaused', { on: false }, 'Your store is open again.')}>Open again</button> : undefined} />
      {store.reviewNote && <div className="banner danger">Note from our team: {store.reviewNote}</div>}
      <div className="grid-2">
        <Card title="Steps" actions={<Badge value={store.status} label={STORE_STATUS[store.status]} />}>
          <ul className="todo">
            {store.checklist.map((c) => {
              const body = <><span className="row gap"><span className={c.ok ? 'success' : 'countdown'}><Icon name={c.ok ? 'check' : 'warning'} bold /></span><strong>{c.label}</strong></span>{WHERE[c.key] && <Icon name="next" size={16} />}</>;
              return <li key={c.key}>{WHERE[c.key] ? <Link to={`${base}/${WHERE[c.key]}`}>{body}</Link> : <a href="#papers" onClick={(e) => { e.preventDefault(); document.getElementById('papers')?.scrollIntoView({ behavior: 'smooth' }); }}>{body}</a>}</li>;
            })}
          </ul>
        </Card>
        <Card title="Web address">
          <div className="stack">
            <div className="mini-card row between"><div><strong>{store.webAddress}</strong><div className="small muted">Your free address, open once the store is live</div></div><button className="btn ghost small" onClick={() => copy(`https://${store.webAddress}`)}>Copy</button></div>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void save('setDomain', { domain: domain.trim().replace(/^https?:\/\//, '').replace(/\/$/, '') }, domain.trim() ? 'Saved. Now add the record below at your domain company.' : 'Removed.'); }}>
              <Field label="Your own domain (optional)"><div className="row gap-sm"><input className="input" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="www.mystore.com" /><button className="btn ghost">Save</button></div></Field>
            </form>
            {store.domain && (store.domainStatus === 'Live' ? <div className="banner ok">{store.domain} opens your store.</div> : (
              <div className="notice">
                <strong>One step at your domain company (GoDaddy, Hostinger or other)</strong>
                <p>Add a CNAME record. Name: <code>{store.domain.split('.')[0]}</code>. Value: <code>{store.webAddress}</code>. We find it by ourselves, usually within a few hours after the store is live.</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card title="KYC papers">
        <div className="grid-2" id="papers">
          {store.documents.map((d) => (
            <div key={d.id} className="stack doc-row">
              <div className="row between"><strong>{d.name}{d.required ? '' : ' (optional)'}</strong><Badge value={d.status} label={d.status === 'Uploaded' ? 'Being checked' : undefined} /></div>
              {d.status === 'Rejected' && d.note && <span className="error small">{d.note}</span>}
              {d.status === 'Verified' ? <a className="link small" href={link(d.url)} target="_blank" rel="noreferrer">Open {d.file}</a> : <FilePick label={d.file ? 'Uploaded' : 'Choose a file'} hint="Photo or PDF" accept="image/jpeg,image/png,image/webp,application/pdf" file={d.file} onPick={(f) => void saveWithFile('uploadDocument', { docId: d.id }, 'fileId', f, `${d.name} uploaded.`)} />}
            </div>
          ))}
        </div>
      </Card>
      <Card title="Who opened or changed what">
        <p className="muted small">Every important change on your store, and every time our team opens your private data with a reason.</p>
        {!accessLog.length ? <div className="empty">Nothing yet.</div> : (
          <TableWrap><table className="table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Reason or detail</th></tr></thead><tbody>
            {accessLog.map((a) => <tr key={a.id}><td>{dateTime(a.at)}</td><td>{a.actorName}</td><td>{ACTION[a.action] ?? a.action.replace(/[._]/g, ' ')}</td><td>{a.note}</td></tr>)}
          </tbody></table></TableWrap>
        )}
      </Card>
    </>
  );
}
