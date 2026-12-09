import React, { useEffect, useState } from 'react';
import {
  ResellerClientRow, createResellerClient, deleteResellerClient, fetchResellerBundle, fetchResellerClients,
  rotateResellerKey, updateResellerClient,
} from '../api/admin';
import { getErrorMessage } from '../api/client';
import { IconPlus } from '../components/icons';
import { Badge, Button, CenterSpinner, EmptyState, ErrorBanner, Field, Modal, formatDate } from '../components/ui';

const tone = (c: ResellerClientRow) => (c.license.ok ? 'success' : c.status === 'draft' ? 'muted' : 'danger');

export default function ResellerPage() {
  const [clients, setClients] = useState<ResellerClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<{ client?: ResellerClientRow } | null>(null);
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
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">White-label clients</h1>
          <div className="page-subtitle">
            Give the whole Autozo platform to another business under its own name, logo, colours and domains. Each client runs on its own
            database; you can suspend or renew it from here, and its server obeys within 5 minutes.
          </div>
        </div>
        <Button onClick={() => setForm({})}>
          <IconPlus size={16} /> New client
        </Button>
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <CenterSpinner />
      ) : clients.length === 0 ? (
        <div className="card"><EmptyState title="No clients yet" hint="Add your first client, then download its hand-over files." /></div>
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr><th>Client</th><th>Domains</th><th>Plan</th><th>Valid till</th><th>Status</th><th>Last check-in</th><th /></tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c._id}>
                  <td style={{ fontWeight: 600 }}>
                    <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 5, background: c.branding.brand || '#0e8a3e', marginRight: 8 }} />
                    {c.name}
                    <div className="cell-muted" style={{ fontWeight: 400 }}>{c.branding.appName}</div>
                  </td>
                  <td className="cell-muted" style={{ fontSize: 12.5 }}>{c.domains.web || '—'}<br />{c.domains.admin || '—'}</td>
                  <td>{c.plan}</td>
                  <td>{c.expiresAt ? formatDate(c.expiresAt) : 'No expiry'}</td>
                  <td><Badge tone={tone(c)}>{c.license.ok ? 'Active' : c.license.reason.replace('_', ' ')}</Badge></td>
                  <td className="cell-muted">{c.lastSeenAt ? formatDate(c.lastSeenAt) : 'Never'}</td>
                  <td>
                    <span className="row-flex" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => setHandover(c)}>Hand-over</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => setForm({ client: c })}>Edit</button>
                      {c.status === 'active' ? (
                        <button className="btn btn-ghost btn-sm" onClick={() => confirm(`Suspend ${c.name}? Their site stops within 5 minutes.`) && act(() => updateResellerClient(c._id, { status: 'suspended' } as never))}>Suspend</button>
                      ) : (
                        <button className="btn btn-ghost btn-sm" onClick={() => act(() => updateResellerClient(c._id, { status: 'active' } as never))}>Activate</button>
                      )}
                      <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete ${c.name} for good?`) && act(() => deleteResellerClient(c._id))}>Delete</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {form && <ClientForm client={form.client} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
      {handover && <Handover client={handover} onClose={() => setHandover(null)} onRotate={() => act(() => rotateResellerKey(handover._id)).then(() => setHandover(null))} />}
    </>
  );
}

function ClientForm({ client, onClose, onSaved }: { client?: ResellerClientRow; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: client?.name ?? '', plan: client?.plan ?? 'standard', expiresAt: client?.expiresAt?.slice(0, 10) ?? '',
    web: client?.domains.web ?? '', admin: client?.domains.admin ?? '', api: client?.domains.api ?? '',
    appName: client?.branding.appName ?? '', tagline: client?.branding.tagline ?? '', logo: client?.branding.logo ?? '',
    brand: client?.branding.brand ?? '', accent: client?.branding.accent ?? '', darkBrand: client?.branding.darkBrand ?? '',
    supportEmail: client?.branding.supportEmail ?? '', supportPhone: client?.branding.supportPhone ?? '',
    address: client?.branding.address ?? '', website: client?.branding.website ?? '',
    ownerName: client?.owner?.name ?? '', ownerPhone: client?.owner?.phone ?? '', ownerEmail: client?.owner?.email ?? '',
    notes: client?.notes ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const input = (k: keyof typeof f, label: string, ph = '', req = false) => (
    <Field label={label}><input value={f[k]} onChange={set(k)} placeholder={ph} required={req} /></Field>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const body = {
      name: f.name, plan: f.plan, expiresAt: f.expiresAt ? new Date(f.expiresAt).toISOString() : null,
      domains: { web: f.web, admin: f.admin, api: f.api },
      branding: {
        appName: f.appName || f.name, tagline: f.tagline, logo: f.logo, brand: f.brand, accent: f.accent, darkBrand: f.darkBrand,
        supportEmail: f.supportEmail, supportPhone: f.supportPhone, address: f.address, website: f.website,
      },
      owner: { name: f.ownerName, phone: f.ownerPhone, email: f.ownerEmail },
      notes: f.notes,
    };
    try {
      if (client) await updateResellerClient(client._id, body as never);
      else await createResellerClient(body as never);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={client ? `Edit ${client.name}` : 'New white-label client'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <ErrorBanner message={error} />
        <div className="field-row">{input('name', 'Client / business name', 'Fresh Mart', true)}{input('plan', 'Plan', 'standard')}</div>
        <div className="field-row">
          {input('appName', 'App & website name', 'Same as business name')}
          {input('tagline', 'Tagline', 'Fresh in minutes')}
        </div>
        <div className="field-row">{input('web', 'Website domain', 'shop.clientdomain.com')}{input('admin', 'Admin panel domain', 'panel.clientdomain.com')}</div>
        <div className="field-row">{input('api', 'API domain', 'api.clientdomain.com')}{input('logo', 'Logo URL', 'https://…/logo.png')}</div>
        <div className="field-row">
          {input('brand', 'Brand colour', '#0e8a3e')}{input('accent', 'Accent colour', '#ffd23f')}{input('darkBrand', 'Dark-mode brand (optional)', '')}
        </div>
        <div className="field-row">{input('supportEmail', 'Support email')}{input('supportPhone', 'Support phone')}</div>
        <div className="field-row">{input('address', 'Address')}{input('website', 'Public website')}</div>
        <div className="field-row">{input('ownerName', 'Owner name')}{input('ownerPhone', 'Owner phone')}{input('ownerEmail', 'Owner email')}</div>
        <div className="field-row">
          <Field label="Valid till (blank = no expiry)"><input type="date" value={f.expiresAt} onChange={set('expiresAt')} /></Field>
          <Field label="Notes"><input value={f.notes} onChange={set('notes')} /></Field>
        </div>
        <div className="modal-actions" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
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
