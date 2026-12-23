import type { Fetch } from './gateways';

/** True only when Meta accepted the message. Business-started messages must use a template Meta approved; ours has one variable, the text. */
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
