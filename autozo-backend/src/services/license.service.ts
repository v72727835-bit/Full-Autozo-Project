import { RequestHandler } from 'express';
import { env } from '../config/env';

/**
 * Runs on a CLIENT's server (only when LICENSE_KEY and LICENSE_URL are set). Every 5 minutes it asks the
 * master panel whether this copy may keep running. A suspended or expired licence answers 503.
 * If the master cannot be reached, the server keeps working (a master outage must not stop a client).
 */
let state = { ok: true, reason: 'active', checkedAt: 0 };

async function refresh() {
  try {
    const res = await fetch(`${env.LICENSE_URL}/${encodeURIComponent(env.LICENSE_KEY ?? '')}`, { signal: AbortSignal.timeout(5000) });
    if (res.status === 404) state = { ok: false, reason: 'unknown_licence', checkedAt: Date.now() };
    else if (res.ok) {
      const body = (await res.json()) as { data?: { ok?: boolean; reason?: string } };
      state = { ok: body.data?.ok !== false, reason: body.data?.reason ?? 'active', checkedAt: Date.now() };
    } else state.checkedAt = Date.now();
  } catch {
    state.checkedAt = Date.now();
  }
}

export const licenseGate: RequestHandler = (req, res, next) => {
  if (!env.LICENSE_KEY || !env.LICENSE_URL) return next();
  const stale = Date.now() - state.checkedAt > 5 * 60_000;
  const go = () => {
    if (state.ok || req.path.startsWith('/health')) return next();
    res.status(503).json({ success: false, message: 'This service is currently unavailable. Please contact the provider.', code: state.reason });
  };
  if (stale) void refresh().then(go);
  else go();
};
