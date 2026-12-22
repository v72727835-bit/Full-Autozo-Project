import path from 'node:path';
import fs from 'node:fs';

/** Everything the server needs from outside. Business settings and gateway keys live in the database instead. */
export interface Config {
  port: number;
  dataDir: string;
  /** Encrypts saved keys and signs file links. Changing it makes saved gateway keys unreadable. */
  secret: string;
  /** Typed once on the first admin visit to create the owner's login. */
  setupCode: string;
  publicUrl: string;
  /** Stores get <slug>.<baseDomain>. */
  baseDomain: string;
}

export function loadConfig(env = process.env): Config {
  const dataDir = path.resolve(env.ANSHPATH_DATA_DIR || 'var');
  fs.mkdirSync(path.join(dataDir, 'files'), { recursive: true });
  let secret = env.ANSHPATH_SECRET || '';
  if (!secret) {
    // First start on a new server: make a secret and keep it next to the database.
    const file = path.join(dataDir, 'secret');
    if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.getRandomValues(Buffer.alloc(32)).toString('hex'), { mode: 0o600 });
    secret = fs.readFileSync(file, 'utf8').trim();
  }
  if (secret.length < 32) throw new Error('ANSHPATH_SECRET must have at least 32 characters');
  return {
    port: Number(env.PORT || 4600),
    dataDir,
    secret,
    setupCode: env.ANSHPATH_SETUP_CODE || '',
    publicUrl: (env.ANSHPATH_PUBLIC_URL || 'https://anshpath.com').replace(/\/$/, ''),
    baseDomain: env.ANSHPATH_BASE_DOMAIN || 'anshpath.com',
  };
}
