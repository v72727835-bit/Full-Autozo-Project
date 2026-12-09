import React, { useEffect, useState } from 'react';
import { ResellerClientRow, createResellerClient, fetchResellerClient, updateResellerClient, uploadImages } from '../api/admin';
import { getErrorMessage } from '../api/client';
import { CenterSpinner } from '../components/ui';
import { useNavigate, useSearchParams } from '../navigation';
import { HACKER_CSS } from './hacker';

const LOGOS = [
  ['web', 'Customer website'], ['customerApp', 'Customer app'], ['admin', 'Admin panel'],
  ['rider', 'Rider app'], ['provider', 'Service provider app'], ['warehouse', 'Warehouse app / panel'],
] as const;
type LogoKey = (typeof LOGOS)[number][0];

const blank = {
  name: '', appName: '', tagline: '', plan: 'standard', expiresAt: '',
  web: '', admin: '', api: '',
  brand: '', accent: '', darkBrand: '', supportEmail: '', supportPhone: '', address: '', website: '',
  ownerName: '', ownerPhone: '', ownerEmail: '', notes: '',
  host: '', port: '22', user: 'root', authType: 'password' as 'password' | 'key', secret: '', dbName: '',
};

export default function ResellerFormPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  const go = useNavigate();
  const [f, setF] = useState(blank);
  const [logos, setLogos] = useState<Partial<Record<LogoKey, string>>>({});
  const [hasSecret, setHasSecret] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<ResellerClientRow | null>(null);

  useEffect(() => {
    if (!id) return;
    fetchResellerClient(id)
      .then((c) => {
        setF({
          name: c.name, appName: c.branding.appName, tagline: c.branding.tagline ?? '', plan: c.plan, expiresAt: c.expiresAt?.slice(0, 10) ?? '',
          web: c.domains.web, admin: c.domains.admin, api: c.domains.api,
          brand: c.branding.brand ?? '', accent: c.branding.accent ?? '', darkBrand: c.branding.darkBrand ?? '',
          supportEmail: c.branding.supportEmail ?? '', supportPhone: c.branding.supportPhone ?? '', address: c.branding.address ?? '', website: c.branding.website ?? '',
          ownerName: c.owner?.name ?? '', ownerPhone: c.owner?.phone ?? '', ownerEmail: c.owner?.email ?? '', notes: c.notes ?? '',
          host: c.server?.host ?? '', port: String(c.server?.port ?? 22), user: c.server?.user ?? 'root',
          authType: c.server?.authType ?? 'password', secret: '', dbName: c.server?.dbName ?? '',
        });
        setLogos(c.logos ?? {});
        setHasSecret(!!c.server?.hasSecret);
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const input = (k: keyof typeof blank, label: string, ph = '', type = 'text') => (
    <div><label>{label}</label><input type={type} value={f[k]} onChange={set(k)} placeholder={ph} autoComplete="off" /></div>
  );

  const pick = async (key: LogoKey, file?: File) => {
    if (!file) return;
    setUploading(key);
    try {
      const [url] = await uploadImages([file]);
      setLogos((l) => ({ ...l, [key]: url }));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setUploading('');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const body = {
      name: f.name, plan: f.plan, expiresAt: f.expiresAt ? new Date(f.expiresAt).toISOString() : null,
      domains: { web: f.web, admin: f.admin, api: f.api },
      branding: {
        appName: f.appName || f.name, tagline: f.tagline, logo: logos.web, brand: f.brand, accent: f.accent, darkBrand: f.darkBrand,
        supportEmail: f.supportEmail, supportPhone: f.supportPhone, address: f.address, website: f.website,
      },
      logos,
      server: { host: f.host, port: Number(f.port) || 22, user: f.user, authType: f.authType, dbName: f.dbName, ...(f.secret ? { secret: f.secret } : {}) },
      owner: { name: f.ownerName, phone: f.ownerPhone, email: f.ownerEmail },
      notes: f.notes,
    };
    try {
      if (id) {
        await updateResellerClient(id, body);
        go('/white-label');
      } else {
        setDone(await createResellerClient(body));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <CenterSpinner />;

  if (done)
    return (
      <div className="hx">
        <style>{HACKER_CSS}</style>
        <h1>target created</h1>
        <div className="log" style={{ margin: '16px 0' }}>
          {`> client      : ${done.name}\n> licence    : issued (draft until you press Activate)\n> github repo: ${done.github?.url ?? 'NOT CREATED - ' + (done.github?.error ?? 'unknown')}`}
        </div>
        <button className="btn" onClick={() => go('/white-label')}>Back to list</button>
      </div>
    );

  return (
    <form className="hx" onSubmit={submit}>
      <style>{HACKER_CSS}</style>
      <div className="bar">
        <h1>{id ? 'root@autozo:~# edit-target' : 'root@autozo:~# new-white-label'}</h1>
        <button type="button" className="btn" onClick={() => go('/white-label')}>&lt; back</button>
      </div>
      <div className="sub">
        Fill every field once. On create, a private GitHub repo is made for this client and described &quot;&lt;name&gt; - Bingoor White Label&quot;.
        The code runs from this (Autozo) server&apos;s repo; the client&apos;s database lives on the client&apos;s own server.
      </div>
      {error && <div className="warn">! {error}</div>}

      <fieldset>
        <legend>Target identity</legend>
        <div className="grid">
          {input('name', 'Client / business name *', 'Fresh Mart')}
          {input('appName', 'Brand name shown everywhere', 'Same as business name')}
          {input('tagline', 'Tagline', 'Fresh in minutes')}
          {input('plan', 'Plan', 'standard')}
          {input('expiresAt', 'Valid till (blank = no expiry)', '', 'date')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Domains (full domain of each panel)</legend>
        <div className="grid">
          {input('web', 'User / customer website *', 'shop.clientdomain.com')}
          {input('admin', 'Admin panel *', 'panel.clientdomain.com')}
          {input('api', 'API *', 'api.clientdomain.com')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Logos (one per panel)</legend>
        <div className="grid">
          {LOGOS.map(([key, label]) => (
            <div key={key}>
              <label>{label}</label>
              <div className="logo">
                {logos[key] ? <img src={logos[key]} alt="" /> : <div className="ph">none</div>}
                <input type="file" accept="image/*" onChange={(e) => pick(key, e.target.files?.[0])} />
              </div>
              {uploading === key && <div className="muted">uploading...</div>}
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Colours &amp; contact</legend>
        <div className="grid">
          {input('brand', 'Brand colour', '#0e8a3e')}
          {input('accent', 'Accent colour', '#ffd23f')}
          {input('darkBrand', 'Dark-mode brand (optional)')}
          {input('supportEmail', 'Support email')}
          {input('supportPhone', 'Support phone')}
          {input('address', 'Address')}
          {input('website', 'Public website')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Client server (database + live apps run here)</legend>
        <div className="warn">The password / key is stored encrypted and is never shown again. Use a dedicated deploy user where you can.</div>
        <div className="grid">
          {input('host', 'Server IP / host', '203.0.113.10')}
          {input('port', 'SSH port', '22', 'number')}
          {input('user', 'SSH user', 'root')}
          <div>
            <label>Login type</label>
            <select value={f.authType} onChange={set('authType')}><option value="password">Password</option><option value="key">Private key</option></select>
          </div>
          <div>
            <label>{f.authType === 'key' ? 'Private key' : 'Password'} {hasSecret && '(saved - leave blank to keep)'}</label>
            {f.authType === 'key'
              ? <textarea rows={3} value={f.secret} onChange={set('secret')} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" />
              : <input type="password" value={f.secret} onChange={set('secret')} autoComplete="new-password" />}
          </div>
          {input('dbName', 'Database name (on that server)', 'freshmart')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Owner &amp; notes</legend>
        <div className="grid">
          {input('ownerName', 'Owner name')}
          {input('ownerPhone', 'Owner phone')}
          {input('ownerEmail', 'Owner email')}
          {input('notes', 'Notes')}
        </div>
      </fieldset>

      <button className="btn" type="submit" disabled={saving}>{saving ? 'executing...' : id ? '> save changes' : '> create white-label'}</button>
    </form>
  );
}
