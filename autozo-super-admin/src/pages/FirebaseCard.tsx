import { useState } from 'react';
import { otpSession, phoneCheck } from '../../../anshpath-panels/ui/phone-check';
import { AskButton, Badge, Card, Field } from '../components/ui';
import { save, useDb } from '../services/admin';
import { toast } from '../services/live';
import type { FirebaseKeys } from '../types';

const FIELDS: [keyof FirebaseKeys, string][] = [['apiKey', 'API key'], ['authDomain', 'Auth domain'], ['projectId', 'Project ID'], ['appId', 'App ID']];
/** Picks the values out of the block that Firebase shows, so nobody has to copy four of them one by one. */
const read = (block: string) => Object.fromEntries(FIELDS.flatMap(([k]) => { const m = block.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`)); return m ? [[k, m[1].trim()]] : []; })) as Partial<FirebaseKeys>;

/** Login OTP for the partner, rider, store and customer logins. */
export function FirebaseCard() {
  const i = useDb().integrations;
  const [keys, setKeys] = useState<FirebaseKeys>(i.firebase ?? { apiKey: '', authDomain: '', projectId: '', appId: '' });
  const [block, setBlock] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const paste = (text: string) => { setBlock(text); const found = read(text); if (Object.keys(found).length) setKeys({ ...keys, ...found }); };
  const connect = async () => { setBusy(true); const r = await save('saveFirebase', keys, 'Firebase is connected'); setBusy(false); if (r.ok) setBlock(''); };
  const sendTest = async (phone: string) => {
    setSentTo('');
    try { await phoneCheck({ check: `${i.otpPage}` }, phone); setSentTo(phone); toast('The OTP is on its way', 'ok'); return { ok: true }; } catch (e) { toast((e as Error).message); return { ok: false }; }
  };
  return (
    <Card title="Login OTP (Firebase)" actions={<Badge value={i.firebaseReady ? 'Connected' : 'Not connected'} tone={i.firebaseReady ? 'green' : 'amber'} />}>
      <div className="stack">
        <p className="small muted">Sends the login OTP to partners, riders, store owners and customers. Until it is connected, only the test numbers below can log in.</p>
        <details className="small">
          <summary>What to do in Firebase first</summary>
          <ol>
            <li>Upgrade the project to the Blaze plan. Google sends OTP SMS only on that plan and charges for each SMS.</li>
            <li>Authentication, Sign-in method: turn on Phone.</li>
            <li>Authentication, Settings, SMS region policy: allow India.</li>
            <li>Authentication, Settings, Authorized domains: add anshpath.com.</li>
            <li>Project settings, Your apps: add a web app and copy its firebaseConfig block.</li>
          </ol>
        </details>
        <Field label="Paste the firebaseConfig block"><textarea className="input" rows={4} spellCheck={false} value={block} placeholder={'const firebaseConfig = { apiKey: "...", ... }'} onChange={(e) => paste(e.target.value)} /></Field>
        {FIELDS.map(([k, label]) => <Field key={k} label={label}><input className="input" autoComplete="off" spellCheck={false} value={keys[k]} onChange={(e) => setKeys({ ...keys, [k]: e.target.value })} /></Field>)}
        <div className="row gap wrap">
          <button className="btn primary" disabled={busy || FIELDS.some(([k]) => !keys[k].trim())} onClick={() => void connect()}>{busy ? 'Checking…' : i.firebaseReady ? 'Save changes' : 'Connect'}</button>
          {i.firebaseReady && <AskButton label="Send a test OTP" numeric ask="Mobile number, 10 digits" go="Send" onGo={sendTest} />}
          {i.firebaseReady && sentTo && <AskButton label="Check the code" numeric ask={`Code from the SMS to ${sentTo}`} go="Check" onGo={(code) => save('testFirebase', { phone: sentTo, session: otpSession(), code }, 'Firebase OTP works')} />}
          {i.firebaseReady && <button className="btn ghost" onClick={() => { if (window.confirm('Disconnect Firebase? Only test numbers can log in after that.')) void save('removeIntegration', { which: 'firebase' }, 'Disconnected'); }}>Disconnect</button>}
        </div>
      </div>
    </Card>
  );
}
