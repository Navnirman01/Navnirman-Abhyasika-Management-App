import type { Slot } from '../types';
import { addDays, dstr, parseD } from './format';

/**
 * All fee amounts live in one editable table (Settings → Fees). The app keeps the table of the open Shakha here
 * (set from the saved settings), so every screen and report uses the same numbers. Amounts are in paise.
 */
export type FeeSection = 'general' | 'mpsc' | 'girls';
export interface FeeBand { section: FeeSection; from: number; to: number; fee: number }
export interface FeeConfig { bands: FeeBand[]; noDesk: number; reg: number; deposit: number; quarterDiscount: number }
/** Default tariff: General 1–18 ₹700 · 19–50 ₹600 · MPSC 51–58 ₹750 · 59–84 ₹650 · Girls 85–93 ₹700 · 94–107 ₹600; no desk ₹500; registration ₹100; deposit ₹200; 3 months ₹150 off. */
export const DEFAULT_FEES: FeeConfig = {
  bands: [
    { section: 'general', from: 1, to: 18, fee: 70000 }, { section: 'general', from: 19, to: 50, fee: 60000 },
    { section: 'mpsc', from: 51, to: 58, fee: 75000 }, { section: 'mpsc', from: 59, to: 84, fee: 65000 },
    { section: 'girls', from: 85, to: 93, fee: 70000 }, { section: 'girls', from: 94, to: 107, fee: 60000 },
  ],
  noDesk: 50000, reg: 10000, deposit: 20000, quarterDiscount: 15000,
};
let cfg: FeeConfig = DEFAULT_FEES;
/** Checks a saved table (from the database or the form); returns null if it is unusable. */
export function cleanFees(x: unknown): FeeConfig | null {
  const c = x as Partial<FeeConfig> | null | undefined;
  if (!c || !Array.isArray(c.bands) || c.bands.length !== DEFAULT_FEES.bands.length) return null;
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000000;
  if (![c.noDesk, c.reg, c.deposit, c.quarterDiscount].every(ok)) return null;
  // the seat ranges are fixed by the floor plan; only the fees can be changed
  const bands = DEFAULT_FEES.bands.map((d, i) => { const f = (c.bands as FeeBand[])[i]?.fee; return ok(f) && (f as number) > 0 ? { ...d, fee: f as number } : null; });
  if (bands.some(b => !b)) return null;
  return { bands: bands as FeeBand[], noDesk: c.noDesk!, reg: c.reg!, deposit: c.deposit!, quarterDiscount: c.quarterDiscount! };
}
export function setFeeConfig(x?: unknown): void { cfg = cleanFees(x) ?? DEFAULT_FEES; }
export const getFeeConfig = (): FeeConfig => cfg;
/** Registration fee and refundable deposit paid once at admission (paise). */
export const regFee = (): number => cfg.reg;
export const depositFee = (): number => cfg.deposit;
/** Monthly fee for a student who is admitted but has no desk yet (paise). */
export const noDeskFee = (): number => cfg.noDesk;
/** Taking 3 months in one go gets this much off (paise). There is no 6-month / 12-month plan. */
export const quarterDiscount = (): number => cfg.quarterDiscount;
export const PLAN_MONTHS = [1, 3];
/** A desk whose monthly fee is at least this much is a "premium" desk (gets the gold border). */
export const PREMIUM_FROM = 70000;

/** Seat number from a desk id such as "G001", "M051" or "b1a2:F085". */
export const seatOf = (deskId: string): number => { const m = /[GMF](\d{3})$/.exec(deskId); return m ? parseInt(m[1], 10) : 0; };

/** Monthly fee by seat number (from the fee table in Settings). 0 for a seat outside the tariff. */
export function seatFee(n: number): number {
  return cfg.bands.find(b => n >= b.from && n <= b.to)?.fee ?? 0;
}
/** Monthly fee of a desk id; "" (no desk) = ₹500. Returns 0 for a desk outside the tariff. */
export const monthlyFee = (deskId: string): number => (deskId ? seatFee(seatOf(deskId)) : cfg.noDesk);
export const isPremiumDesk = (deskId: string): boolean => !!deskId && seatFee(seatOf(deskId)) >= PREMIUM_FROM;
/** Morning and Night shifts pay the same monthly fee (the desk tariff). */
export const slotFee = (monthly: number, _slot: Slot): number => monthly;

export const monthEnd = (s: string): string => { const d = parseD(s); return dstr(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
const daysInMonth = (s: string): number => parseD(monthEnd(s)).getDate();

/**
 * Fee for joining on `start`. Billing runs by calendar month, so the first (part) month is charged
 * day by day (monthly ÷ 30 per day, from the joining day to the end of the month) and renewal
 * always falls on the 1st. months = 3 adds two full months and takes ₹150 off.
 */
export function periodFee(monthly: number, months: number, start: string): { total: number; validTill: string; firstDays: number; firstFee: number } {
  const dim = daysInMonth(start);
  const day = parseD(start).getDate();
  const firstDays = dim - day + 1;
  const firstFee = day === 1 ? monthly : Math.min(monthly, Math.round((monthly * firstDays) / 30 / 100) * 100);
  const d = parseD(start);
  const validTill = dstr(new Date(d.getFullYear(), d.getMonth() + months, 0));
  const total = firstFee + (months - 1) * monthly - (months >= 3 ? cfg.quarterDiscount : 0);
  return { total: Math.max(0, total), validTill, firstDays, firstFee };
}
/** Extra fee when a student with no desk moves onto a priced desk: the monthly difference for the days left. */
export function moveDifference(oldMonthly: number, newMonthly: number, from: string, validTill: string): number {
  if (validTill < from) return 0;
  const days = Math.min(30, Math.round((parseD(validTill).getTime() - parseD(from).getTime()) / 86400000) + 1);
  return Math.round(((newMonthly - oldMonthly) * days) / 30 / 100) * 100;
}
export const nextMonthStart = (s: string): string => addDays(monthEnd(s), 1);

/** Fee for a month is due by the 3rd; from the 4th every day counts as late. */
export const GRACE_DAY = 3;
/** Days late for a period that starts on `periodStart`, seen on `today` (0 when on time). */
export function lateDays(periodStart: string, today: string): number {
  const due = periodStart.slice(0, 8) + String(GRACE_DAY).padStart(2, '0');
  if (today <= due) return 0;
  return Math.round((parseD(today).getTime() - parseD(due).getTime()) / 86400000);
}
/** The deposit is returned only after 3 full months of study (policy). */
export const DEPOSIT_MONTHS = 3;
export function depositPolicy(startDate: string, today: string): { months: number; eligible: boolean; eligibleFrom: string } {
  const d = parseD(startDate);
  const from = dstr(new Date(d.getFullYear(), d.getMonth() + DEPOSIT_MONTHS, d.getDate()));
  const t = parseD(today);
  let months = (t.getFullYear() - d.getFullYear()) * 12 + (t.getMonth() - d.getMonth());
  if (t.getDate() < d.getDate()) months--;
  return { months: Math.max(0, months), eligible: today >= from, eligibleFrom: from };
}

/** Standard price of a plan (not prorated): months × monthly fee, quarter discount off for 3 months. Shown in the plan dropdowns. */
export const planPrice = (monthly: number, months: number): number => Math.max(0, months * monthly - (months >= 3 ? cfg.quarterDiscount : 0));

export interface TariffRow { category: string; type: 'Premium' | 'Normal'; seats: string; monthly: number; quarter: number }
const SECTION_LABEL: Record<FeeSection, string> = { general: 'General', mpsc: 'MPSC', girls: 'Girls' };
/** The fee table shown in Settings → Fees, read from the same table the app charges from. */
export function tariffTable(c: FeeConfig = cfg): TariffRow[] {
  return c.bands.map(b => ({ category: SECTION_LABEL[b.section], type: b.fee >= PREMIUM_FROM ? 'Premium' : 'Normal', seats: b.from === b.to ? String(b.from) : `${b.from} – ${b.to}`, monthly: b.fee, quarter: Math.max(0, 3 * b.fee - c.quarterDiscount) }));
}
