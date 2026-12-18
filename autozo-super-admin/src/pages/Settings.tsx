import { useEffect, useState } from 'react';
import { Card, Field, PageHeader, Toggle } from '../components/ui';
import { getSettings, PlatformSettings, saveSettings } from '../services/admin.service';
import { USE_MOCK } from '../services/api';

export function SettingsPage() {
  const [s, setS] = useState<PlatformSettings | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { getSettings().then(setS); }, []);
  if (!s) return null;
  const num = (k: keyof PlatformSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(e.target.value) });

  return (
    <>
      <PageHeader title="Settings" sub="Platform rules used by all apps" actions={
        <button className="btn primary" onClick={async () => { await saveSettings(s); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>{saved ? 'Saved' : 'Save settings'}</button>
      } />
      <div className="grid-2">
        <Card title="Orders & quotes">
          <div className="stack">
            <Field label="Quote expires after (hours)"><input className="input" type="number" value={s.quoteExpiryHours} onChange={num('quoteExpiryHours')} /></Field>
            <Field label="Default GST %"><input className="input" type="number" value={s.defaultGst} onChange={num('defaultGst')} /></Field>
            <div className="row gap">
              <Field label="Delivery fee (₹)"><input className="input" type="number" value={s.deliveryFee} onChange={num('deliveryFee')} /></Field>
              <Field label="Free delivery above (₹)"><input className="input" type="number" value={s.freeDeliveryAbove} onChange={num('freeDeliveryAbove')} /></Field>
            </div>
          </div>
        </Card>
        <Card title="Partners & riders">
          <div className="stack">
            <div className="row gap">
              <Field label="Smallest service area (km)"><input className="input" type="number" value={s.minRadiusKm} onChange={num('minRadiusKm')} /></Field>
              <Field label="Largest service area (km)"><input className="input" type="number" value={s.maxRadiusKm} onChange={num('maxRadiusKm')} /></Field>
            </div>
            <Field label="Rider pay per delivery (₹)"><input className="input" type="number" value={s.riderPayPerDelivery} onChange={num('riderPayPerDelivery')} /></Field>
          </div>
        </Card>
        <Card title="Login & app">
          <div className="stack">
            <Field label="OTP length"><input className="input" type="number" value={s.otpLength} onChange={num('otpLength')} /></Field>
            <Toggle checked={s.hindiDefault} onChange={(v) => setS({ ...s, hindiDefault: v })} label="Open customer app in Hindi by default" />
            <Toggle checked={s.maintenanceMode} onChange={(v) => setS({ ...s, maintenanceMode: v })} label="Maintenance mode (apps show a notice)" />
          </div>
        </Card>
        <Card title="Support contact">
          <div className="stack">
            <Field label="Support phone"><input className="input" value={s.supportPhone} onChange={(e) => setS({ ...s, supportPhone: e.target.value })} /></Field>
            <Field label="Support email"><input className="input" value={s.supportEmail} onChange={(e) => setS({ ...s, supportEmail: e.target.value })} /></Field>
            {USE_MOCK && <p className="small muted">Demo data: settings are kept only until the page is reloaded.</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
