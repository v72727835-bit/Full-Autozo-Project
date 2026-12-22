/** What the server knows about the logged-in rider. See live.ts for how it stays fresh. */
import { createLive } from './live';
import type { Alert, Conversation, DeliveryJob, RiderProfile, Settlement } from '../types';

export interface Db {
  rider: RiderProfile | null;
  jobs: DeliveryJob[];
  alerts: Alert[];
  conversations: Conversation[];
  settlements: Settlement[];
  /** The phone is proved by OTP but the rider is not registered yet. */
  isNew?: boolean;
  phone?: string;
}

const EMPTY: Db = { rider: null, jobs: [], alerts: [], conversations: [], settlements: [] };

export const live = createLive<Db>('rider', EMPTY, 'anshpath_rider_token');
export const { getDb, useDb, useStatus, refresh, send, upload } = live;
