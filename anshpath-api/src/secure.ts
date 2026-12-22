import crypto from 'node:crypto';

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = () => crypto.randomBytes(32).toString('base64url');
export const digits = (n: number) => String(crypto.randomInt(10 ** (n - 1), 10 ** n));

export const sameText = (a: string, b: string) => crypto.timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));

export function hashPassword(plain: string) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('base64')}.${crypto.scryptSync(plain, salt, 32).toString('base64')}`;
}
export function checkPassword(plain: string, stored: string) {
  const [salt, hash] = stored.split('.');
  return crypto.timingSafeEqual(crypto.scryptSync(plain, Buffer.from(salt, 'base64'), 32), Buffer.from(hash, 'base64'));
}

/** Encrypts keys and bank numbers before they are stored. A copy of the database alone does not reveal them. */
export class Box {
  private key: Buffer;
  constructor(private secret: string) { this.key = crypto.scryptSync(secret, 'anshpath-box', 32); }
  seal(plain: string) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
    return [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
  }
  open(sealed: string) {
    const [iv, tag, data] = sealed.split('.').map((p) => Buffer.from(p, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  }
  sign(text: string) { return crypto.createHmac('sha256', this.secret).update(text).digest('base64url').slice(0, 32); }
}
