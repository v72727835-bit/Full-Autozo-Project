import { AppError } from './db';

/** Hosted payment pages: the customer pays on the gateway's own page, so no card data ever touches us. */
export type Fetch = typeof fetch;
export const GATEWAYS = ['Razorpay', 'Cashfree'] as const;

export interface Keys { gateway: string; keyId: string; secret: string }
export interface LinkInput { ref: string; amount: number; name: string; phone: string; purpose: string; returnUrl: string }
export interface LinkState { paid: boolean; closed: boolean; paymentId?: string; amount?: number; method?: string }

const CF_VERSION = '2026-01-01';
const cashfreeBase = (keyId: string) => (keyId.startsWith('TEST') ? 'https://sandbox.cashfree.com/pg' : 'https://api.cashfree.com/pg');

async function call(f: Fetch, k: Keys, method: string, path: string, body?: unknown): Promise<any> {
  const rzp = k.gateway === 'Razorpay';
  if (!rzp && k.gateway !== 'Cashfree') throw new AppError(`${k.gateway} is not supported yet. Use Razorpay or Cashfree.`);
  const headers: Record<string, string> = rzp
    ? { Authorization: `Basic ${Buffer.from(`${k.keyId}:${k.secret}`).toString('base64')}` }
    : { 'x-client-id': k.keyId, 'x-client-secret': k.secret, 'x-api-version': CF_VERSION };
  let res: Response;
  try {
    res = await f(`${rzp ? 'https://api.razorpay.com/v1' : cashfreeBase(k.keyId)}${path}`, {
      method, headers: { ...headers, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000),
    });
  } catch { throw new AppError(`Could not reach ${k.gateway}. Try again.`, 502); }
  const json: any = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) throw new AppError(`${k.gateway} did not accept these keys`);
  if (!res.ok) throw Object.assign(new AppError(`${k.gateway}: ${json?.error?.description ?? json?.message ?? 'request failed'}`, 502), { upstream: res.status });
  return json;
}

/** Asks the gateway a harmless question that only works with right keys. */
export async function checkKeys(f: Fetch, k: Keys) {
  if (k.gateway === 'Razorpay') { await call(f, k, 'GET', '/payments?count=1'); return; }
  try { await call(f, k, 'GET', '/links/key-check-only'); } catch (e: any) { if (e.upstream !== 404) throw e; }
}

export async function createLink(f: Fetch, k: Keys, i: LinkInput): Promise<{ id: string; url: string }> {
  if (k.gateway === 'Razorpay') {
    const r = await call(f, k, 'POST', '/payment_links', {
      amount: Math.round(i.amount * 100), currency: 'INR', description: i.purpose, reference_id: i.ref,
      customer: { name: i.name, contact: `+91${i.phone}` }, notify: { sms: false, email: false }, callback_url: i.returnUrl, callback_method: 'get',
    });
    return { id: r.id, url: r.short_url };
  }
  const r = await call(f, k, 'POST', '/links', {
    link_id: i.ref, link_amount: i.amount, link_currency: 'INR', link_purpose: i.purpose,
    customer_details: { customer_name: i.name, customer_phone: i.phone }, link_notify: { send_sms: false, send_email: false }, link_meta: { return_url: i.returnUrl },
  });
  return { id: r.link_id, url: r.link_url };
}

/** The only thing that marks an order paid: the gateway's own answer, never what the browser says. */
export async function linkState(f: Fetch, k: Keys, id: string): Promise<LinkState> {
  if (k.gateway === 'Razorpay') {
    const r = await call(f, k, 'GET', `/payment_links/${encodeURIComponent(id)}`);
    const p = r.payments?.[0];
    return { paid: r.status === 'paid', closed: ['expired', 'cancelled'].includes(r.status), paymentId: p?.payment_id, method: p?.method, amount: (r.amount_paid ?? 0) / 100 };
  }
  const r = await call(f, k, 'GET', `/links/${encodeURIComponent(id)}`);
  if (r.link_status !== 'PAID') return { paid: false, closed: ['EXPIRED', 'CANCELLED'].includes(r.link_status) };
  const orders = await call(f, k, 'GET', `/links/${encodeURIComponent(id)}/orders`);
  return { paid: true, closed: true, paymentId: orders?.[0]?.order_id, amount: Number(r.link_amount_paid) };
}

export async function refund(f: Fetch, k: Keys, paymentId: string, amount: number, ref: string): Promise<string> {
  if (k.gateway === 'Razorpay') return (await call(f, k, 'POST', `/payments/${encodeURIComponent(paymentId)}/refund`, { amount: Math.round(amount * 100), notes: { ref } })).id;
  const r = await call(f, k, 'POST', `/orders/${encodeURIComponent(paymentId)}/refunds`, { refund_amount: amount, refund_id: ref });
  return r.cf_refund_id ?? r.refund_id;
}
