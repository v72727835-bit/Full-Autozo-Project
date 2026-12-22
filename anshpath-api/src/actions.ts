import { z } from 'zod';
import type { Ctx } from './app';
import { AppError } from './db';

/**
 * One thing a panel can do. The input is checked, the permission is checked,
 * and a normal action runs inside one database transaction.
 */
export interface Action { schema: z.ZodTypeAny; run: (c: Ctx, input: any) => unknown; section?: string; async?: boolean }
export type Actions = Record<string, Action>;

export const act = <S extends z.ZodTypeAny>(schema: S, run: (c: Ctx, input: z.output<S>) => unknown, section?: string): Action => ({ schema, run, section });
/** Talks to an outside service, so it opens its own transactions. */
export const actAsync = <S extends z.ZodTypeAny>(schema: S, run: (c: Ctx, input: z.output<S>) => Promise<unknown>, section?: string): Action => ({ schema, run, section, async: true });

export function mayEdit(c: Ctx, section?: string) {
  if (section && c.perms[section] !== 'edit') throw new AppError('Your login does not have permission for this', 403);
}

/* ---- fields used by several panels ---- */
export const id = z.string().min(1).max(80);
export const text = (max = 300, min = 1) => z.string().trim().min(min).max(max);
export const opt = (max = 300) => z.string().trim().max(max).optional();
export const phone = z.string().transform((s) => s.replace(/\D/g, '').slice(-10)).refine((s) => /^[6-9]\d{9}$/.test(s), 'Enter a 10-digit mobile number');
export const pincode = z.string().regex(/^[1-9]\d{5}$/, 'Pincode has 6 digits');
export const gstin = z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'GSTIN has 15 characters, like 09ABCDE1234F1Z5');
export const pan = z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'PAN looks like ABCDE1234F');
export const money = z.number().finite().min(0).max(10_000_000);
export const point = z.object({ lat: z.number().min(6).max(38), lng: z.number().min(68).max(98) });
export const bankInput = z.object({
  holder: text(100, 3), bank: text(80, 2), account: z.string().regex(/^\d{9,18}$/, 'Account number has 9 to 18 digits'),
  ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC looks like SBIN0001234'), autoUpdate: z.boolean().default(true),
});
export const vehicle = z.object({
  id: opt(80), type: opt(30), brand: text(60), model: text(60), variant: z.string().max(60).default(''), year: z.number().int().min(1950).max(2100), fuel: z.string().max(30).default(''),
  engine: opt(60), transmission: opt(30), plateNumber: opt(20), vin: opt(20), color: opt(30),
}).strip();
