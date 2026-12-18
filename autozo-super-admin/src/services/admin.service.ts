/**
 * Every admin action goes through here. On demo data the change is applied
 * to the in-memory db; with a backend each function becomes one request
 * (see ENDPOINTS in api.ts).
 */
import { mutate } from './db';
import { ENDPOINTS, request, USE_MOCK } from './api';
import type {
  AccountStatus, Audience, CategoryId, ComplaintStatus, MasterModel, OrderStatus,
  Verification, WhiteLabelBusiness,
} from '../types';

const nowIso = () => new Date().toISOString();

export const DEMO_ADMIN = { email: 'admin@autozo.in', password: 'Admin@123', name: 'Super Admin' };

export async function login(email: string, password: string): Promise<{ name: string; email: string }> {
  if (!USE_MOCK) {
    const res = await request<{ token: string; name: string; email: string }>(ENDPOINTS.login, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('azsa_token', res.token);
    return res;
  }
  if (email.trim().toLowerCase() === DEMO_ADMIN.email && password === DEMO_ADMIN.password) {
    localStorage.setItem('azsa_token', 'demo');
    return { name: DEMO_ADMIN.name, email: DEMO_ADMIN.email };
  }
  throw new Error('Wrong email or password');
}

export function logout() {
  localStorage.removeItem('azsa_token');
}

export function setCustomerStatus(id: string, status: AccountStatus) {
  mutate((d) => {
    const c = d.customers.find((x) => x.id === id);
    if (c) c.status = status;
  });
}

export function setPartnerVerification(id: string, verification: Verification) {
  mutate((d) => {
    const p = d.partners.find((x) => x.id === id);
    if (!p) return;
    p.verification = verification;
    p.status = verification === 'Rejected' ? 'Blocked' : 'Active';
    if (verification === 'Verified') p.documents = p.documents.map((doc) => ({ ...doc, ok: true }));
  });
}

export function setPartnerStatus(id: string, status: AccountStatus) {
  mutate((d) => {
    const p = d.partners.find((x) => x.id === id);
    if (p) p.status = status;
  });
}

export function updatePartner(id: string, patch: { serviceRadiusKm?: number; photoProofRequired?: boolean; specialist?: string; bankAutoUpdate?: boolean }) {
  mutate((d) => {
    const p = d.partners.find((x) => x.id === id);
    if (!p) return;
    if (patch.serviceRadiusKm !== undefined) p.serviceRadiusKm = Math.min(50, Math.max(5, patch.serviceRadiusKm));
    if (patch.photoProofRequired !== undefined) p.photoProofRequired = patch.photoProofRequired;
    if (patch.specialist !== undefined) p.specialist = patch.specialist || undefined;
    if (patch.bankAutoUpdate !== undefined) p.bank.autoUpdate = patch.bankAutoUpdate;
  });
}

export function setRiderVerification(id: string, verification: Verification) {
  mutate((d) => {
    const r = d.riders.find((x) => x.id === id);
    if (r) r.verification = verification;
  });
}

export function addVehicleModel(m: Omit<MasterModel, 'id' | 'partsMapped'>) {
  mutate((d) => {
    d.vehicleMaster.unshift({ ...m, id: `vm${Date.now()}`, partsMapped: 0 });
  });
}

export function toggleCategory(id: CategoryId) {
  mutate((d) => {
    const c = d.categories.find((x) => x.id === id);
    if (c) c.enabled = !c.enabled;
  });
}

export function setOrderStatus(id: string, status: OrderStatus, note?: string) {
  mutate((d) => {
    const o = d.orders.find((x) => x.id === id);
    if (!o) return;
    o.status = status;
    o.timeline.push({ status, at: nowIso(), by: 'admin', note: note || 'Updated by admin' });
  });
}

export function assignRider(orderId: string, riderId: string) {
  mutate((d) => {
    const o = d.orders.find((x) => x.id === orderId);
    const r = d.riders.find((x) => x.id === riderId);
    if (!o || !r) return;
    o.riderId = riderId;
    o.timeline.push({ status: o.status, at: nowIso(), by: 'admin', note: `Rider ${r.name} assigned` });
  });
}

export function settle(id: string) {
  mutate((d) => {
    const s = d.settlements.find((x) => x.id === id);
    if (!s || s.status === 'Settled') return;
    s.status = 'Settled';
    s.settledAt = nowIso();
    s.reference = `UTR${Math.floor(100000000 + Math.random() * 899999999)}`;
    if (s.payee === 'rider') {
      const r = d.riders.find((x) => x.id === s.payeeId);
      if (r) {
        r.earningsPaid += s.amount;
        r.earningsDue = Math.max(0, r.earningsDue - s.amount);
      }
    }
  });
}

export function updateComplaint(id: string, status: ComplaintStatus, note: string) {
  mutate((d) => {
    const c = d.complaints.find((x) => x.id === id);
    if (!c) return;
    c.status = status;
    c.updates.push({ status, at: nowIso(), note: note || `Marked ${status}` });
  });
}

export function sendNotification(audience: Audience, title: string, body: string) {
  mutate((d) => {
    const reach =
      audience === 'Customers' ? d.customers.length
        : audience === 'Partners' ? d.partners.length
          : audience === 'Riders' ? d.riders.length
            : d.customers.length + d.partners.length + d.riders.length;
    d.sent.unshift({ id: `NT${Date.now()}`, audience, title, body, sentAt: nowIso(), reach });
  });
}

export function replyInbox(id: string, text: string) {
  mutate((d) => {
    const m = d.inbox.find((x) => x.id === id);
    if (!m) return;
    m.read = true;
    m.replies.push({ text, at: nowIso() });
  });
}

export function markInboxRead(id: string) {
  mutate((d) => {
    const m = d.inbox.find((x) => x.id === id);
    if (m) m.read = true;
  });
}

export function saveWhiteLabel(wl: WhiteLabelBusiness) {
  mutate((d) => {
    const clean = { ...wl, serviceRadiusKm: Math.min(50, Math.max(5, wl.serviceRadiusKm)) };
    const i = d.whiteLabels.findIndex((x) => x.id === wl.id);
    if (i >= 0) d.whiteLabels[i] = clean;
    else d.whiteLabels.unshift(clean);
  });
}

export function addPartner(input: { name: string; owner: string; phone: string; type: string; categories: CategoryId[]; city: string; pincode: string; serviceRadiusKm: number; specialist?: string; gstin?: string }) {
  mutate((d) => {
    const id = `BP${200 + d.partners.length + 1 + Math.floor(Math.random() * 50)}`;
    d.partners.unshift({
      ...input,
      id,
      specialist: input.specialist || undefined,
      gstin: input.gstin || undefined,
      serviceRadiusKm: Math.min(50, Math.max(5, input.serviceRadiusKm)),
      rating: 0,
      orders: 0,
      verification: 'Pending',
      status: 'Active',
      documents: [
        { name: 'Aadhaar', ok: false },
        { name: 'PAN', ok: false },
        { name: 'GST certificate', ok: false },
        { name: 'Shop photo', ok: false },
      ],
      photoProofRequired: input.categories.includes('washing'),
      bank: { holder: input.owner, bank: '', accountLast4: '', ifsc: '', autoUpdate: false },
      joinedAt: new Date().toISOString(),
    });
  });
}

/** Platform settings (demo). */
export interface PlatformSettings {
  defaultGst: number;
  minRadiusKm: number;
  maxRadiusKm: number;
  quoteExpiryHours: number;
  riderPayPerDelivery: number;
  freeDeliveryAbove: number;
  deliveryFee: number;
  otpLength: number;
  supportPhone: string;
  supportEmail: string;
  hindiDefault: boolean;
  maintenanceMode: boolean;
}

let settings: PlatformSettings = {
  defaultGst: 18,
  minRadiusKm: 5,
  maxRadiusKm: 50,
  quoteExpiryHours: 24,
  riderPayPerDelivery: 60,
  freeDeliveryAbove: 999,
  deliveryFee: 40,
  otpLength: 6,
  supportPhone: '+91 90000 00000',
  supportEmail: 'support@autozo.in',
  hindiDefault: false,
  maintenanceMode: false,
};

export async function getSettings(): Promise<PlatformSettings> {
  return { ...settings };
}

export async function saveSettings(next: PlatformSettings): Promise<void> {
  settings = { ...next };
}
