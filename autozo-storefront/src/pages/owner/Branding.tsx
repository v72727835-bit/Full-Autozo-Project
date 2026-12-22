import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { brandVars } from '../../lib';
import { useDb } from '../../services/db';
import { storeBySlug, updateStore } from '../../services/store.service';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { Card, Field, FilePick, PageHeader } from '../../components/ui';
import type { Store } from '../../types';

const COLORS = ['#F59E0B', '#10B981', '#3B82F6', '#F43F5E', '#A78BFA', '#06B6D4', '#EAB308', '#F97316', '#EC4899', '#84CC16'];

export function BrandingPage() {
  const { slug } = useParams();
  const db = useDb();
  const store = storeBySlug(db, slug)!;
  const [draft, setDraft] = useState<Store>(store);
  const [saved, setSaved] = useState(false);
  const set = (p: Partial<Store>) => { setDraft((d) => ({ ...d, ...p })); setSaved(false); };
  const garage = store.categories.includes('garage') || store.categories.includes('battery');
  const valid = draft.name.trim() && draft.logoText.trim();

  return (
    <>
      <PageHeader title="Logo & look" sub="Your store shows your own name, logo and colour to customers. Autozo stays in the small print only." />
      <div className="grid-2">
        <Card title="Your brand">
          <div className="stack">
            <Field label="Store name"><input className="input" value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Line under the name"><input className="input" value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} /></Field>
            {garage && <Field label="Garage specialist (shown on your store)"><input className="input" value={draft.specialist ?? ''} placeholder="e.g. Engine & AC specialist" onChange={(e) => set({ specialist: e.target.value || undefined })} /></Field>}
            <Field label="Logo letters (used when no logo file)"><input className="input upper" maxLength={3} value={draft.logoText} onChange={(e) => set({ logoText: e.target.value.toUpperCase() })} /></Field>
            <FilePick label="Logo file" accept="image/png,image/jpeg,image/svg+xml" file={draft.logoFile} onPick={(f) => set({ logoFile: f })} hint="PNG, JPG or SVG, square works best" />
            {draft.logoFile && <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => set({ logoFile: undefined })}>Remove logo file</button>}
            <Field label="Brand colour">
              <div className="row gap wrap">
                <div className="swatches">
                  {COLORS.map((c) => <button key={c} className={`swatch-btn ${draft.logoColor.toUpperCase() === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ logoColor: c })} aria-label={c} />)}
                </div>
                <input type="color" value={draft.logoColor} onChange={(e) => set({ logoColor: e.target.value.toUpperCase() })} style={{ width: 44, height: 34, background: 'none', border: 'none' }} />
              </div>
            </Field>
            <div className="row gap">
              <button className="btn primary" disabled={!valid} onClick={() => { updateStore(store.id, { name: draft.name.trim(), tagline: draft.tagline, specialist: draft.specialist, logoText: draft.logoText.trim(), logoFile: draft.logoFile, logoColor: draft.logoColor }); setSaved(true); }}>Save</button>
              <button className="btn ghost" onClick={() => { setDraft(store); setSaved(false); }}>Undo changes</button>
              {saved && <span className="success">Saved. Your store shows it now.</span>}
            </div>
          </div>
        </Card>
        <Card title="Preview on a phone">
          <div className="row" style={{ justifyContent: 'center' }}>
            <div className="preview-phone" style={brandVars(draft)}>
              <div className="pp-top"><Logo store={draft} size="sm" /><strong className="ellipsis">{draft.name || 'Store name'}</strong></div>
              <div className="pp-body">
                <div className="sf-hero">
                  <div className="row gap"><Logo store={draft} /><div><strong>{draft.name}</strong><div className="small muted">{draft.tagline}</div></div></div>
                  {draft.specialist && <span className="owner-chip"><Icon name="wrench" size={15} />{draft.specialist}</span>}
                </div>
                <div className="product" style={{ padding: 10 }}>
                  <strong className="small">Sample item</strong>
                  <div className="row between"><span className="price" style={{ fontSize: 16 }}>₹999</span><button className="btn primary small">Add</button></div>
                </div>
                <button className="btn primary block">Pay with {store.gateway}</button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
