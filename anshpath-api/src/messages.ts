import type { Fetch } from './gateways';

/** SMS and WhatsApp. Each returns true only when the provider accepted the message. */
export interface SmsKeys { provider: string; id: string; sender: string; otpTemplate: string; alertTemplate: string; secret: string }

export async function sendOtpSms(f: Fetch, k: SmsKeys, phone: string, otp: string, minutes: number): Promise<boolean> {
  if (k.provider === 'msg91') {
    const q = new URLSearchParams({ template_id: k.otpTemplate, mobile: `91${phone}`, otp, otp_expiry: String(minutes) });
    return ok(f(`https://control.msg91.com/api/v5/otp?${q}`, { method: 'POST', headers: { authkey: k.secret, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(10_000) }), (j) => j.type === 'success');
  }
  if (k.provider === 'twilio') return twilio(f, k, phone, `${otp} is your login code. It works for ${minutes} minutes. Do not share it.`);
  return false;
}

export async function sendAlertSms(f: Fetch, k: SmsKeys, phone: string, text: string): Promise<boolean> {
  if (k.provider === 'msg91' && k.alertTemplate) {
    return ok(f('https://control.msg91.com/api/v5/flow', {
      method: 'POST', headers: { authkey: k.secret, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ template_id: k.alertTemplate, recipients: [{ mobiles: `91${phone}`, text }] }),
    }), (j) => j.type === 'success');
  }
  if (k.provider === 'twilio') return twilio(f, k, phone, text);
  return false;
}

const twilio = (f: Fetch, k: SmsKeys, phone: string, text: string) =>
  ok(f(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(k.id)}/Messages.json`, {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Basic ${Buffer.from(`${k.id}:${k.secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: `+91${phone}`, From: k.sender, Body: text }).toString(),
  }), () => true);

/** Business-started WhatsApp messages must use a template Meta approved; ours has one variable, the text. */
export const sendWhatsapp = (f: Fetch, k: { phoneId: string; template: string; lang: string; secret: string }, phone: string, text: string) =>
  ok(f(`https://graph.facebook.com/v26.0/${encodeURIComponent(k.phoneId)}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${k.secret}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: `91${phone}`, type: 'template',
      template: { name: k.template, language: { code: k.lang || 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text }] }] },
    }),
  }), () => true);

async function ok(p: Promise<Response>, good: (j: any) => boolean) {
  try {
    const r = await p;
    const j = await r.json().catch(() => ({}));
    if (r.ok && good(j)) return true;
    console.error('message not accepted', r.status, JSON.stringify(j).slice(0, 200));
  } catch (e) { console.error('message failed', (e as Error).message); }
  return false;
}
