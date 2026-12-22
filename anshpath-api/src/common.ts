import type { z } from 'zod';
import { App, ADMIN, Ctx } from './app';
import { AppError, nowIso } from './db';
import type * as T from './types';
import type { bankInput } from './actions';

/** Pieces shared by the partner, rider and store panels. */
export function newBank(app: App, b: z.output<typeof bankInput>): T.Bank {
  return { holder: b.holder, bank: b.bank, accountLast4: b.account.slice(-4), ifsc: b.ifsc, autoUpdate: b.autoUpdate, sealed: app.box.seal(b.account), verified: false, updatedAt: nowIso() };
}
export const emptyBank = (holder = ''): T.Bank => ({ holder, bank: '', accountLast4: '', ifsc: '', autoUpdate: false, verified: false });
/** The full account number never goes to a list; see revealBank in admin.ts. */
export const showBank = ({ sealed: _s, ...b }: T.Bank) => b;

export const kyc = (list: [string, string, boolean][]): T.Kyc[] => list.map(([id, name, required]) => ({ id, name, required, status: 'Missing' }));
export const PARTNER_DOCS = (goods: boolean) => kyc([['aadhaar', 'Owner Aadhaar', true], ['pan', 'PAN card', true], ['gst', 'GST certificate', goods], ['shop', 'Shop / office photo', true], ['cheque', 'Cancelled cheque', true]]);
export const RIDER_DOCS = () => kyc([['aadhaar', 'Aadhaar card', true], ['dl', 'Driving licence', true], ['rc', 'Vehicle RC', true], ['insurance', 'Vehicle insurance', true], ['photo', 'Your photo', true], ['cheque', 'Cancelled cheque or passbook', true]]);
export const STORE_DOCS = () => kyc([['aadhaar', 'Owner Aadhaar', true], ['pan', 'PAN card', true], ['gst', 'GST certificate', true], ['address', 'Address proof', true], ['shop', 'Shop photo', true], ['cheque', 'Cancelled cheque', true]]);

export function putDoc(app: App, docs: T.Kyc[], docId: string, fileId: string, owner: string) {
  const d = docs.find((x) => x.id === docId);
  if (!d) throw new AppError('Document not found', 404);
  const f = app.ownFile(fileId, owner);
  Object.assign(d, { file: f.name, fileId, status: 'Uploaded' });
}
export const showDocs = (app: App, docs: T.Kyc[]) => docs.map(({ fileId, ...d }) => ({ ...d, url: app.fileUrl(fileId) }));

export const showAlerts = (app: App, to: string) => app.alerts.find({ to }, { limit: 150 }).map(({ to: _t, ...a }) => a);
export function readAlerts(app: App, to: string, id?: string) {
  for (const a of app.alerts.find({ to, read: false })) if (!id || a.id === id) { a.read = true; app.alerts.save(a); }
}

/** Chats in the shape all panels already use: me / them. */
export function showChats(app: App, address: string) {
  return app.chatsOf(address).map(({ chat, messages, other, unread }) => {
    const kind = other === ADMIN ? 'support' : other.split(':')[0];
    return { id: chat.id, with: kind, title: chat.names[other] ?? 'Support', orderId: chat.orderId, jobId: chat.jobId, unread, messages: messages.map((m) => ({ from: m.from === address ? 'me' : m.from === 'system' ? 'system' : 'them', text: m.text, at: m.at })) };
  });
}
export function sendChat(app: App, c: Ctx, chatId: string, body: string) {
  app.say(chatId, c.address, body);
  const chat = app.chats.need(chatId);
  for (const m of chat.members) if (m !== c.address) app.notify(m, { type: 'chat', title: `Message from ${c.name || 'customer'}`, body: body.slice(0, 120), link: '/messages', orderId: chat.orderId });
}

export const rating = (x: { ratingSum: number; ratingCount: number }) => (x.ratingCount ? Math.round((x.ratingSum / x.ratingCount) * 10) / 10 : 0);
