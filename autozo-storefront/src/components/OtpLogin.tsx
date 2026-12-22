import { FormEvent, useState } from 'react';
import { toast } from '../services/live';

/** Mobile number, then the OTP from the SMS. Used by shoppers and by store owners. */
export function OtpLogin({ send, verify, start = '', cta = 'Send OTP' }: { send: (phone: string) => Promise<unknown>; verify: (phone: string, code: string) => Promise<unknown>; start?: string; cta?: string }) {
  const [phone, setPhone] = useState(start);
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<unknown>) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const submit = (e: FormEvent) => { e.preventDefault(); void run(async () => { if (sent) await verify(phone, otp); else { await send(phone); setSent(true); } }); };
  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        <span>Mobile number</span>
        <span className="row gap-sm">
          <span className="input" style={{ width: 64 }}>+91</span>
          <input className="input" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} placeholder="10 digits" onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '')); setSent(false); setOtp(''); }} />
        </span>
      </label>
      {sent && (
        <label className="field">
          <span>OTP sent to +91 {phone}</span>
          <input className="input otp-input" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
        </label>
      )}
      {err && <span className="error" role="alert">{err}</span>}
      <button className="btn primary block" disabled={busy || (sent ? otp.length !== 6 : phone.length !== 10)}>{busy ? 'One moment…' : sent ? 'Log in' : cta}</button>
      {sent && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void run(async () => { await send(phone); setOtp(''); toast('A new OTP is on the way.', 'ok'); })}>Send the OTP again</button>}
    </form>
  );
}
