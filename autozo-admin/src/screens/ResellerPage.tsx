import React, { useEffect, useState } from 'react';
import {
  ResellerClientRow, deleteResellerClient, fetchResellerBundle, fetchResellerClients,
  rotateResellerKey, updateResellerClient,
} from '../api/admin';
import { getErrorMessage } from '../api/client';
import { useNavigate } from '../navigation';
import { HACKER_CSS } from './hacker';
import { Button, CenterSpinner, ErrorBanner, Field, Modal, formatDate } from '../components/ui';


export default function ResellerPage() {
  const [clients, setClients] = useState<ResellerClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const go = useNavigate();
  const [handover, setHandover] = useState<ResellerClientRow | null>(null);

  const load = () => {
    setLoading(true);
    fetchResellerClients().then(setClients).catch((e) => setError(getErrorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      setError('');
      await fn();
      load();
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <div className="hx">
      <style>{HACKER_CSS}</style>
      <div className="bar">
        <h1>root@autozo:~# white-label</h1>
        <button className="btn" onClick={() => go('/white-label/new')}>+ new white-label</button>
      </div>
      <div className="sub">
        Hand the whole platform to another business under its own name, logo and domains. Code stays on this server; the client&apos;s database and
        apps run on the client&apos;s server. Suspend or renew from here, the client obeys within 5 minutes.
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <CenterSpinner />
      ) : clients.length === 0 ? (
        <div className="log">&gt; no targets yet. press [+ new white-label] to add the first client.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr><th>Client</th><th>Domains</th><th>Repo</th><th>Valid till</th><th>Status</th><th>Last ping</th><th /></tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c._id}>
                  <td><b>{c.name}</b><div className="muted">{c.branding.appName}</div></td>
                  <td className="muted">{c.domains.web || '—'}<br />{c.domains.admin || '—'}<br />{c.domains.api || '—'}</td>
                  <td>{c.github?.url ? <a href={c.github.url} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{c.github.repo}</a> : <span className="muted" title={c.github?.error}>{c.github?.error ? 'failed' : '—'}</span>}</td>
                  <td>{c.expiresAt ? formatDate(c.expiresAt) : 'no expiry'}</td>
                  <td><span className={`tag${c.license.ok ? '' : ' bad'}`}>{c.license.ok ? 'live' : c.license.reason.replace('_', ' ')}</span></td>
                  <td className="muted">{c.lastSeenAt ? formatDate(c.lastSeenAt) : 'never'}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button className="btn" onClick={() => setHandover(c)}>Hand-over</button>
                      <button className="btn" onClick={() => go(`/white-label/edit?id=${c._id}`)}>Edit</button>
                      {c.status === 'active' ? (
                        <button className="btn red" onClick={() => confirm(`Suspend ${c.name}? Their site stops within 5 minutes.`) && act(() => updateResellerClient(c._id, { status: 'suspended' }))}>Suspend</button>
                      ) : (
                        <button className="btn" onClick={() => act(() => updateResellerClient(c._id, { status: 'active' }))}>Activate</button>
                      )}
                      <button className="btn red" onClick={() => confirm(`Delete ${c.name} for good?`) && act(() => deleteResellerClient(c._id))}>Delete</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {handover && <Handover client={handover} onClose={() => setHandover(null)} onRotate={() => act(() => rotateResellerKey(handover._id)).then(() => setHandover(null))} />}
    </div>
  );
}

function download(name: string, content: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function Handover({ client, onClose, onRotate }: { client: ResellerClientRow; onClose: () => void; onRotate: () => void }) {
  const [ip, setIp] = useState('');
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchResellerBundle>> | null>(null);
  const [error, setError] = useState('');

  const generate = () => {
    setError('');
    fetchResellerBundle(client._id, ip).then(setData).catch((e) => setError(getErrorMessage(e)));
  };

  return (
    <Modal title={`Hand-over: ${client.name}`} onClose={onClose} wide>
      <ErrorBanner message={error} />
      <p className="cell-muted">
        These files put {client.branding.appName} live on the client&apos;s own VPS under their domains. Generating makes fresh database and login secrets, so
        download the files now and keep them safe; they are not stored here.
      </p>
      <div className="field-row">
        <Field label="Client server IP (for the DNS list)"><input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="e.g. 203.0.113.10" /></Field>
        <div style={{ alignSelf: 'end' }}><Button onClick={generate}>Generate files</Button></div>
      </div>
      {data && (
        <>
          <h4>Ask the client to add these DNS records</h4>
          <table className="table"><tbody>{data.dns.map((r) => <tr key={r.host}><td>{r.type}</td><td>{r.host}</td><td>{r.value}</td></tr>)}</tbody></table>
          <h4>Files</h4>
          <div className="row-flex" style={{ gap: 8, flexWrap: 'wrap' }}>
            {data.files.map((f) => <button key={f.name} className="btn btn-secondary btn-sm" onClick={() => download(f.name, f.content)}>Download {f.name}</button>)}
          </div>
        </>
      )}
      <hr />
      <div className="row-flex" style={{ justifyContent: 'space-between', gap: 8 }}>
        <span className="cell-muted" style={{ fontSize: 12.5 }}>Licence key ends …{client.licenseKey.slice(-6)}</span>
        <button className="btn btn-danger btn-sm" onClick={() => confirm('Make a new licence key? The running server stops until it gets the new backend.env.') && onRotate()}>Rotate licence key</button>
      </div>
    </Modal>
  );
}
