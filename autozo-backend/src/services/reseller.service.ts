import crypto from 'crypto';
import { IResellerClient } from '../models/ResellerClient';

export const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'client';

export const newLicenseKey = () => 'AZ-' + crypto.randomBytes(18).toString('hex');

/** Where the client's server asks "am I still allowed to run?". */
export const licenseUrl = (masterApi: string) => `${masterApi.replace(/\/+$/, '')}/reseller/license`;

/** Status a client's server sees: active, or why it must stop. */
export function licenseState(c: Pick<IResellerClient, 'status' | 'expiresAt'>): { ok: boolean; reason: string } {
  if (c.status === 'suspended') return { ok: false, reason: 'suspended' };
  if (c.status === 'draft') return { ok: false, reason: 'not_activated' };
  if (c.expiresAt && c.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };
  return { ok: true, reason: 'active' };
}

/** The DNS records the client must add at their domain registrar. */
export function dnsRecords(c: IResellerClient, serverIp: string) {
  return [c.domains.web, c.domains.admin, c.domains.api]
    .filter(Boolean)
    .map((host) => ({ type: 'A', host, value: serverIp || '<SERVER_IP>' }));
}

export interface BundleFile { name: string; content: string }

/**
 * Everything needed to put this client live on a fresh VPS: environment files, nginx config,
 * branding file and one installer script. Secrets are generated here and shown once to the reseller.
 */
export function buildBundle(c: IResellerClient, opts: { masterApi: string; serverIp: string; mongoUri?: string }): BundleFile[] {
  const { web, admin, api } = c.domains;
  const secret = () => crypto.randomBytes(32).toString('hex');
  const backendEnv = [
    'NODE_ENV=production',
    'PORT=5000',
    `MONGO_URI=${opts.mongoUri || `mongodb://127.0.0.1:27017/${c.slug}`}`,
    `JWT_ACCESS_SECRET=${secret()}`,
    `JWT_REFRESH_SECRET=${secret()}`,
    `CORS_ORIGINS=${[web, admin].filter(Boolean).map((d) => `https://${d}`).join(',') || '*'}`,
    `LICENSE_KEY=${c.licenseKey}`,
    `LICENSE_URL=${licenseUrl(opts.masterApi)}`,
    '',
  ].join('\n');
  const apiUrl = `https://${api}/api/v1`;
  const branding = JSON.stringify({ ...c.branding, brandName: c.branding.appName }, null, 2) + '\n';

  const server = (host: string, port: number) => `server {
    listen 80;
    server_name ${host};
    client_max_body_size 50m;
    location / {
        proxy_pass http://127.0.0.1:${port};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
`;
  const nginx = [server(api, 5000), server(web, 3000), server(admin, 3001)].join('\n');

  const install = `#!/usr/bin/env bash
# Installs ${c.branding.appName} on this server. Run as root on a fresh Ubuntu VPS, from the folder holding this bundle.
# Needs: git, node 20+, npm, nginx, mongodb, certbot. Set REPO to the Autozo repository URL.
set -euo pipefail
REPO="\${REPO:?set REPO=<git url of the Autozo repository>}"
APP=/srv/${c.slug}
git clone "$REPO" "$APP"
cp backend.env "$APP/autozo-backend/.env"
cp branding.json "$APP/autozo-backend/branding.json"
echo "NEXT_PUBLIC_API_URL=${apiUrl}" > "$APP/autozo-web/.env.production"
echo "NEXT_PUBLIC_API_URL=${apiUrl}" > "$APP/autozo-admin/.env.production"
(cd "$APP/autozo-backend" && npm ci && npm run build && npm run apply-branding)
(cd "$APP/autozo-web" && npm ci && npm run build)
(cd "$APP/autozo-admin" && npm ci && npm run build)
cp nginx.conf /etc/nginx/conf.d/${c.slug}.conf && nginx -t && systemctl reload nginx
certbot --nginx --non-interactive --agree-tos --redirect -d ${api} -d ${web} -d ${admin} -m "\${CERT_EMAIL:?set CERT_EMAIL}"
command -v pm2 >/dev/null || npm i -g pm2
(cd "$APP/autozo-backend" && pm2 start npm --name ${c.slug}-api -- start)
(cd "$APP/autozo-web" && PORT=3000 pm2 start npm --name ${c.slug}-web -- start)
(cd "$APP/autozo-admin" && PORT=3001 pm2 start npm --name ${c.slug}-admin -- start)
pm2 save
echo "Done. Create the client's first admin: cd $APP/autozo-backend && npm run create-admin"
`;
  const readme = `# ${c.branding.appName} - hand-over

1. DNS (at the client's domain registrar), point these to ${opts.serverIp || '<SERVER_IP>'}:
${dnsRecords(c, opts.serverIp).map((r) => `   ${r.type}  ${r.host}  ${r.value}`).join('\n')}
2. On the VPS: REPO=<repo url> CERT_EMAIL=<email> bash install.sh
3. Create the first admin with \`npm run create-admin\`; the client logs in at https://${admin}
4. Suspend or renew this client any time from the reseller panel; the server obeys within 5 minutes.
`;
  return [
    { name: 'backend.env', content: backendEnv },
    { name: 'branding.json', content: branding },
    { name: 'nginx.conf', content: nginx },
    { name: 'install.sh', content: install },
    { name: 'README.txt', content: readme },
  ];
}
