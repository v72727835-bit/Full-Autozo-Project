import { ReactNode, useState } from 'react';
import { AskButton, Badge, Card, Field, PageHeader } from '../components/ui';
import { save, useDb } from '../services/admin';

const secretHint = (ready: boolean) => (ready ? 'Saved. Type only to change it.' : '');
/** Keys go straight to the server, are stored encrypted, and are never shown again. */
export function IntegrationsPage() {
  const i = useDb().integrations;
  const [pay, setPay] = useState({ gateway: i.gateway || 'Razorpay', keyId: i.gatewayKeyId ?? '', secret: '' });
  const [sms, setSms] = useState({ provider: i.smsProvider || 'msg91', smsId: i.smsId ?? '', sender: i.smsSender ?? '', otpTemplate: i.smsOtpTemplate ?? '', alertTemplate: i.smsAlertTemplate ?? '', secret: '' });
  const [wa, setWa] = useState({ phoneId: i.waPhoneId ?? '', template: i.waTemplate ?? '', lang: i.waLang || 'en', secret: '' });
  const [veh, setVeh] = useState({ url: i.vehicleUrl ?? '', secret: '' });
  const [nums, setNums] = useState(i.testNumbers);
  const [busy, setBusy] = useState('');
  const go = async (key: string, action: string, input: object, done: string, after?: () => void) => { setBusy(key); const r = await save(action, input, done); setBusy(''); if (r.ok) after?.(); };
  const input = (value: string, set: (v: string) => void, more: { type?: string; placeholder?: string } = {}) => <input className="input" value={value} autoComplete="off" spellCheck={false} {...more} onChange={(e) => set(e.target.value)} />;
  const buttons = (key: string, ready: boolean, action: () => void, which: string, extra?: ReactNode) => (
    <div className="row gap wrap"><button className="btn primary" disabled={busy === key} onClick={action}>{busy === key ? 'Checking…' : ready ? 'Save changes' : 'Connect'}</button>{extra}{ready && <button className="btn ghost" onClick={() => { if (window.confirm('Disconnect this? It stops working at once.')) void save('removeIntegration', { which }, 'Disconnected'); }}>Disconnect</button>}</div>
  );
  const state = (ok: boolean) => <Badge value={ok ? 'Connected' : 'Not connected'} tone={ok ? 'green' : 'amber'} />;
  const tester = (which: 'sms' | 'whatsapp') => <AskButton label="Send a test" numeric ask="Mobile number, 10 digits" go="Send" onGo={(phone) => save('sendTest', { which, phone }, 'The provider accepted the message')} />;
  return (
    <>
      <PageHeader title="Connections" sub="Services the platform uses. Keys are stored encrypted and never shown again." />
      <div className="grid-2">
        <Card title="Login OTP and SMS" actions={state(i.smsReady)}>
          <div className="stack">
            <p className="small muted">Until this is connected, only the test numbers below can log in.</p>
            <Field label="Provider"><select className="input" value={sms.provider} onChange={(e) => setSms({ ...sms, provider: e.target.value as 'msg91' })}><option value="msg91">MSG91</option><option value="twilio">Twilio</option></select></Field>
            {sms.provider === 'twilio' ? <div className="row gap"><Field label="Account SID">{input(sms.smsId, (v) => setSms({ ...sms, smsId: v }))}</Field><Field label="Sender number">{input(sms.sender, (v) => setSms({ ...sms, sender: v }))}</Field></div> : <div className="row gap"><Field label="OTP template id">{input(sms.otpTemplate, (v) => setSms({ ...sms, otpTemplate: v }))}</Field><Field label="Order update template id (optional)">{input(sms.alertTemplate, (v) => setSms({ ...sms, alertTemplate: v }))}</Field></div>}
            <Field label={sms.provider === 'twilio' ? 'Auth token' : 'Auth key'}>{input(sms.secret, (v) => setSms({ ...sms, secret: v }), { type: 'password', placeholder: secretHint(i.smsReady) })}</Field>
            {buttons('sms', i.smsReady, () => void go('sms', 'saveSms', sms, 'SMS is connected', () => setSms({ ...sms, secret: '' })), 'sms', i.smsReady && tester('sms'))}
          </div>
        </Card>
        <Card title="Online payments" actions={state(i.gatewayReady)}>
          <div className="stack">
            <p className="small muted">For the marketplace, and for stores you allow to use your account. We test the keys before saving.</p>
            <Field label="Gateway"><select className="input" value={pay.gateway} onChange={(e) => setPay({ ...pay, gateway: e.target.value })}><option>Razorpay</option><option>Cashfree</option></select></Field>
            <Field label={pay.gateway === 'Cashfree' ? 'App ID' : 'Key ID'}>{input(pay.keyId, (v) => setPay({ ...pay, keyId: v }))}</Field>
            <Field label="Secret key">{input(pay.secret, (v) => setPay({ ...pay, secret: v }), { type: 'password', placeholder: i.gatewayReady ? 'Type the secret again to change anything' : '' })}</Field>
            {buttons('pay', i.gatewayReady, () => void go('pay', 'saveGateway', pay, 'Payments are connected', () => setPay({ ...pay, secret: '' })), 'gateway')}
          </div>
        </Card>
        <Card title="WhatsApp updates" actions={state(i.whatsappReady)}>
          <div className="stack">
            <p className="small muted">Meta WhatsApp Business. The approved template needs one text field for the message.</p>
            <Field label="Phone number ID">{input(wa.phoneId, (v) => setWa({ ...wa, phoneId: v }))}</Field>
            <div className="row gap"><Field label="Template name">{input(wa.template, (v) => setWa({ ...wa, template: v }))}</Field><Field label="Language code">{input(wa.lang, (v) => setWa({ ...wa, lang: v }))}</Field></div>
            <Field label="Access token">{input(wa.secret, (v) => setWa({ ...wa, secret: v }), { type: 'password', placeholder: secretHint(i.whatsappReady) })}</Field>
            {buttons('wa', i.whatsappReady, () => void go('wa', 'saveWhatsapp', wa, 'WhatsApp is connected', () => setWa({ ...wa, secret: '' })), 'whatsapp', i.whatsappReady && tester('whatsapp'))}
          </div>
        </Card>
        <Card title="Number plate and VIN search" actions={state(i.vehicleReady)}>
          <div className="stack">
            <p className="small muted">From a licensed provider of vehicle data. Without it customers pick the vehicle from the list.</p>
            <Field label="Address of the service">{input(veh.url, (v) => setVeh({ ...veh, url: v }), { placeholder: 'https://provider.example/rc/{plate}' })}</Field>
            <Field label="Key">{input(veh.secret, (v) => setVeh({ ...veh, secret: v }), { type: 'password', placeholder: secretHint(i.vehicleReady) })}</Field>
            {buttons('veh', i.vehicleReady, () => void go('veh', 'saveVehicleProvider', veh, 'Vehicle search is connected', () => setVeh({ ...veh, secret: '' })), 'vehicle')}
          </div>
        </Card>
        <Card title="Test numbers">
          <div className="stack">
            <p className="small muted">These mobile numbers log in with a fixed code and get no SMS. Use them to try the apps, and remove them after SMS is connected.</p>
            {nums.map((n, k) => (
              <div key={k} className="row gap">
                <input className="input" aria-label="Mobile number" inputMode="numeric" placeholder="Mobile, 10 digits" value={n.phone} onChange={(e) => setNums(nums.map((x, j) => (j === k ? { ...x, phone: e.target.value.replace(/\D/g, '').slice(0, 10) } : x)))} />
                <input className="input" aria-label="Code" inputMode="numeric" placeholder="Code, 6 digits" value={n.otp} onChange={(e) => setNums(nums.map((x, j) => (j === k ? { ...x, otp: e.target.value.replace(/\D/g, '').slice(0, 6) } : x)))} />
                <button className="btn ghost small" onClick={() => setNums(nums.filter((_, j) => j !== k))}>Remove</button>
              </div>
            ))}
            <div className="row gap"><button className="btn ghost" onClick={() => setNums([...nums, { phone: '', otp: '' }])}>Add number</button><button className="btn primary" disabled={nums.some((n) => n.phone.length !== 10 || n.otp.length !== 6)} onClick={() => void save('saveTestNumbers', { list: nums }, 'Test numbers saved')}>Save numbers</button></div>
          </div>
        </Card>
      </div>
    </>
  );
}
