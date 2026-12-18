import type { Slot } from '../types';
import { addDays, dstr, parseD } from './format';

/** Registration fee and refundable deposit paid once at admission (paise). */
export const REG_FEE = 10000;
export const DEPOSIT = 20000;
/** Monthly fee for a student who is admitted but has no desk yet (paise). */
export const NO_DESK_FEE = 50000;
/** Taking 3 months in one go gets this much off (paise). There is no 6-month / 12-month plan. */
export const QUARTER_DISCOUNT = 15000;
export const PLAN_MONTHS = [1, 3];
/** A desk whose monthly fee is at least this much is a "premium" desk (gets the gold border). */
export const PREMIUM_FROM = 70000;

/** Seat number from a desk id such as "G001", "M051" or "b1a2:F085". */
export const seatOf = (deskId: string): number => { const m = /[GMF](\d{3})$/.exec(deskId); return m ? parseInt(m[1], 10) : 0; };

/** Monthly fee by seat number: 1–18 ₹700 · 19–50 ₹600 · 51–58 ₹750 · 59–84 ₹650 · 85–93 ₹700 · 94–107 ₹600. */
export function seatFee(n: number): number {
  if (n >= 1 && n <= 18) return 70000;
  if (n >= 19 && n <= 50) return 60000;
  if (n >= 51 && n <= 58) return 75000;
  if (n >= 59 && n <= 84) return 65000;
  if (n >= 85 && n <= 93) return 70000;
  if (n >= 94 && n <= 107) return 60000;
  return 0;
}
/** Monthly fee of a desk id; "" (no desk) = ₹500. Returns 0 for a desk outside the tariff. */
export const monthlyFee = (deskId: string): number => (deskId ? seatFee(seatOf(deskId)) : NO_DESK_FEE);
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
  const total = firstFee + (months - 1) * monthly - (months >= 3 ? QUARTER_DISCOUNT : 0);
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

/** Standard price of a plan (not prorated): months × monthly fee, ₹150 off for 3 months. Shown in the plan dropdowns. */
export const planPrice = (monthly: number, months: number): number => Math.max(0, months * monthly - (months >= 3 ? QUARTER_DISCOUNT : 0));

/** Seat ranges of the three desk categories (seats 1–107 of the floor plan). */
const CATEGORY_SEATS = [
  { key: 'general', label: 'General', from: 1, to: 50 },
  { key: 'mpsc', label: 'MPSC', from: 51, to: 84 },
  { key: 'girls', label: 'Girls', from: 85, to: 107 },
] as const;
export interface TariffRow { category: string; type: 'Premium' | 'Normal'; seats: string; monthly: number; quarter: number }
/** The fee table shown in Settings → Fees. Built from seatFee(), so it can never differ from what the app charges. */
export function tariffTable(): TariffRow[] {
  const rows: TariffRow[] = [];
  for (const c of CATEGORY_SEATS) {
    let from: number = c.from;
    for (let n: number = c.from; n <= c.to; n++) {
      if (n === c.to || seatFee(n + 1) !== seatFee(n)) {
        const monthly = seatFee(n);
        rows.push({ category: c.label, type: monthly >= PREMIUM_FROM ? 'Premium' : 'Normal', seats: from === n ? String(n) : `${from} – ${n}`, monthly, quarter: planPrice(monthly, 3) });
        from = n + 1;
      }
    }
  }
  return rows;
}
