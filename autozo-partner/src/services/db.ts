/** What the server knows about the logged-in business. See live.ts for how it stays fresh. */
import { createLive } from './live';
import type { Alert, CatalogItem, Complaint, Conversation, Lead, Order, PartnerProfile, Settlement } from '../types';

export interface Db {
  partner: PartnerProfile | null;
  leads: Lead[];
  orders: Order[];
  catalog: CatalogItem[];
  complaints: Complaint[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
  /** Names as the admin has them now. */
  categories?: { id: string; name: string }[];
  /** The phone is proved by OTP but the business is not registered yet. */
  isNew?: boolean;
  phone?: string;
}

const EMPTY: Db = { partner: null, leads: [], orders: [], catalog: [], complaints: [], alerts: [], conversations: [], settlements: [] };

export const live = createLive<Db>('partner', EMPTY, 'anshpath_partner_token');
export const { getDb, useDb, useStatus, refresh, send, upload } = live;
