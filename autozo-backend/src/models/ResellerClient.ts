import { Schema, model } from 'mongoose';

/**
 * A white-label client of the reseller (master) panel. Each client gets its own copy of Autozo
 * (own database, own domains) with its own name, logo and colours. The licence key lets the
 * client's server ask the master whether it is still allowed to run (see services/license.service.ts).
 */
export interface IResellerClient {
  name: string;
  slug: string;
  status: 'draft' | 'active' | 'suspended';
  plan: string;
  /** After this date the client's server stops serving (null = never expires). */
  expiresAt?: Date | null;
  licenseKey: string;
  domains: { web: string; admin: string; api: string };
  branding: {
    appName: string; tagline?: string; logo?: string; brand?: string; accent?: string; darkBrand?: string;
    supportEmail?: string; supportPhone?: string; address?: string; website?: string;
  };
  /** One logo per panel (URLs). */
  logos: { web?: string; admin?: string; customerApp?: string; rider?: string; provider?: string; warehouse?: string };
  /** The client's own server: the database and the live apps run there; the code stays on the master. Secret is stored encrypted. */
  server: { host?: string; port?: number; user?: string; authType?: 'password' | 'key'; secret?: string; dbName?: string };
  /** Repository created on GitHub for this client. */
  github?: { repo?: string; url?: string; error?: string };
  owner: { name?: string; email?: string; phone?: string };
  notes?: string;
  lastSeenAt?: Date | null;
}

const clientSchema = new Schema<IResellerClient>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    status: { type: String, enum: ['draft', 'active', 'suspended'], default: 'draft', index: true },
    plan: { type: String, default: 'standard', trim: true },
    expiresAt: { type: Date, default: null },
    licenseKey: { type: String, required: true, unique: true },
    domains: {
      web: { type: String, default: '', trim: true, lowercase: true },
      admin: { type: String, default: '', trim: true, lowercase: true },
      api: { type: String, default: '', trim: true, lowercase: true },
    },
    branding: {
      appName: { type: String, required: true, trim: true },
      tagline: { type: String, trim: true }, logo: String,
      brand: { type: String, trim: true }, accent: { type: String, trim: true }, darkBrand: { type: String, trim: true },
      supportEmail: { type: String, trim: true }, supportPhone: { type: String, trim: true },
      address: { type: String, trim: true }, website: { type: String, trim: true },
    },
    logos: { web: String, admin: String, customerApp: String, rider: String, provider: String, warehouse: String },
    server: {
      host: { type: String, trim: true }, port: { type: Number, default: 22 }, user: { type: String, trim: true },
      authType: { type: String, enum: ['password', 'key'], default: 'password' }, secret: { type: String, select: false }, dbName: { type: String, trim: true },
    },
    github: { repo: String, url: String, error: String },
    owner: { name: { type: String, trim: true }, email: { type: String, trim: true }, phone: { type: String, trim: true } },
    notes: { type: String, trim: true },
    lastSeenAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const ResellerClient = model<IResellerClient>('ResellerClient', clientSchema);
