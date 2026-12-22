import { useState } from 'react';
import { brandVars } from '../../lib';
import { categoryName, useMaster } from '../../services/master';
import { save, upload, useOwner } from '../../services/owner';
import { gps, toast } from '../../services/live';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { Card, Field, FilePick, PageHeader } from '../../components/ui';

const COLORS = ['#C2410C', '#B91C1C', '#BE185D', '#6D28D9', '#1D4ED8', '#0E7490', '#0F766E', '#15803D', '#A16207', '#1F2937'];
const LOGO_TYPES = 'image/jpeg,image/png,image/webp';

export function BrandingPage() {
  const { store } = useOwner();
  const { categories } = useMaster();
  const from = () => ({ name: store.name, tagline: store.tagline, specialist: store.specialist ?? '', logoText: store.logoText, logoColor: store.logoColor, carePhone: store.carePhone, careEmail: store.careEmail ?? '', address: store.address, city: store.city });
  const [d, setD] = useState(from);
  const [logo, setLogo] = useState<{ file?: File; url?: string }>({ url: store.logoUrl });
  const [photo, setPhoto] = useState<File>();
  const [at, setAt] = useState<{ lat: number; lng: number }>();
  const [cats, setCats] = useState(store.categories);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const shown = { ...store, ...d, logoUrl: logo.url };
  const submit = async () => {
    setBusy(true);
    const l = logo.file && await upload(logo.file); const p = photo && await upload(photo);
    if ((!logo.file || l) && (!photo || p)) {
      const r = await save('updateStore', { ...d, logoFileId: l ? l.id : logo.url ? undefined : null, photoFileId: p ? p.id : undefined, at }, 'Saved. Your store shows it now.');
      if (r.ok) { setLogo({ url: r.ok ? logo.url : undefined }); setPhoto(undefined); setAt(undefined); }
    }
    setBusy(false);
  };
  const sameCats = cats.length === store.categories.length && cats.every((c) => store.categories.includes(c));
  return (
    <>
      <PageHeader title="Logo & look" sub="Customers see your name, logo and colour everywhere: the website, the browser tab, the bill and the home screen icon." actions={<button className="btn primary" disabled={busy || !d.name.trim() || !d.logoText.trim()} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</button>} />
      <div className="grid-2">
        <div className="stack">
          <Card title="Your brand">
            <div className="stack">
              <Field label="Store name"><input className="input" value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Line under the name"><input className="input" value={d.tagline} onChange={(e) => set({ tagline: e.target.value })} /></Field>
              <Field label="Specialist in (optional)"><input className="input" value={d.specialist} placeholder="Engine and AC specialist" onChange={(e) => set({ specialist: e.target.value })} /></Field>
              <FilePick label="Logo" accept={LOGO_TYPES} file={logo.file?.name ?? (logo.url ? store.logoFile ?? 'Logo added' : undefined)} onPick={(f) => setLogo({ file: f, url: URL.createObjectURL(f) })} hint="JPG, PNG or WEBP, square works best" />
              {logo.url && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setLogo({})}>Remove the logo and use letters</button>}
              <Field label="Letters when there is no logo"><input className="input upper" maxLength={3} value={d.logoText} onChange={(e) => set({ logoText: e.target.value.toUpperCase() })} /></Field>
              <div className="field">
                <span>Brand colour</span>
                <div className="swatches">
                  {COLORS.map((c) => <button key={c} type="button" className={`swatch-btn ${d.logoColor.toUpperCase() === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ logoColor: c })} aria-label={`Colour ${c}`} />)}
                  <input type="color" aria-label="Another colour" value={d.logoColor} onChange={(e) => set({ logoColor: e.target.value.toUpperCase() })} />
                </div>
              </div>
              <FilePick label="Shop photo (optional)" accept={LOGO_TYPES} file={photo?.name ?? (store.photoUrl ? 'Photo added' : undefined)} onPick={setPhoto} hint="Shown at the top of your store" />
            </div>
          </Card>
          <Card title="Contact and address">
            <div className="form-grid">
              <Field label="Customer care number"><input className="input" value={d.carePhone} onChange={(e) => set({ carePhone: e.target.value })} /></Field>
              <Field label="Customer care email"><input className="input" type="email" value={d.careEmail} onChange={(e) => set({ careEmail: e.target.value })} /></Field>
              <Field label="Shop address" className="full"><input className="input" value={d.address} onChange={(e) => set({ address: e.target.value })} /></Field>
              <Field label="City"><input className="input" value={d.city} onChange={(e) => set({ city: e.target.value })} /></Field>
              <div className="field"><span>Exact place on the map</span><button type="button" className="btn ghost" onClick={async () => { const p = await gps(); if (p) { setAt(p); toast('Place found. Press Save to keep it.', 'ok'); } else toast('GPS is off or not allowed.'); }}><Icon name="pin" size={18} />{at ? 'Found, press Save' : 'I am at the shop now'}</button></div>
            </div>
          </Card>
          <Card title="What you do" actions={!sameCats && <button className="btn primary small" disabled={!cats.length} onClick={() => void save('saveCategories', { categories: cats })}>Save categories</button>}>
            <div className="row gap-sm wrap">{categories.map((c) => { const on = cats.includes(c.id); return <label key={c.id} className="check-chip"><input type="checkbox" checked={on} onChange={() => setCats(on ? cats.filter((x) => x !== c.id) : [...cats, c.id])} />{c.name || categoryName(c.id)}</label>; })}</div>
          </Card>
        </div>
        <Card title="On your customer's phone">
          <div className="row" style={{ justifyContent: 'center' }}>
            <div className="preview-phone" style={brandVars(shown)}>
              <div className="pp-top"><Logo store={shown} size="sm" /><strong className="ellipsis">{d.name || 'Store name'}</strong></div>
              <div className="pp-body">
                <div className="sf-hero">
                  <div className="row gap"><Logo store={shown} /><div><strong>{d.name}</strong><div className="small">{d.tagline}</div></div></div>
                  {d.specialist && <span className="owner-chip"><Icon name="wrench" size={15} />{d.specialist}</span>}
                </div>
                <div className="product"><strong>One of your items</strong><div className="row between"><span className="price">₹999</span><span className="btn primary small">Add</span></div></div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
