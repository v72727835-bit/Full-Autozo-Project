/**
 * Run on a white-label client's server after install: copies branding.json (from the reseller panel)
 * into this copy's settings, so name, logo, colours and contact details are the client's own.
 *
 * Usage: npm run apply-branding            (reads ./branding.json)
 *        npm run apply-branding -- path/to/branding.json
 */
import fs from 'fs';
import { connectDB, disconnectDB } from './config/db';
import { Settings } from './models/Settings';
import { getSettingsDoc } from './services/settings.service';

async function main() {
  const file = process.argv[2] ?? 'branding.json';
  const b = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, string | undefined> & { logos?: Record<string, string | undefined> };
  await connectDB();
  await getSettingsDoc();
  const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));
  const $set = {
    ...Object.fromEntries(Object.entries(clean({
      name: b.appName, tagline: b.tagline, logo: b.logo, email: b.supportEmail, phone: b.supportPhone, address: b.address, website: b.website,
    })).map(([k, v]) => [`company.${k}`, v])),
    ...Object.fromEntries(Object.entries(clean({ brand: b.brand, accent: b.accent, darkBrand: b.darkBrand })).map(([k, v]) => [`theme.${k}`, v])),
    ...Object.fromEntries(Object.entries(clean(b.logos ?? {})).map(([k, v]) => [`panelLogos.${k}`, v])),
    ...(b.logos?.web && !b.logo ? { 'company.logo': b.logos.web } : {}),
    ...(b.supportPhone ? { supportPhone: b.supportPhone } : {}),
  };
  await Settings.updateOne({ key: 'global' }, { $set });
  console.log(`Branding applied for "${b.appName}".`);
  await disconnectDB();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
