/** Shareable receipt links. Live mode uses Supabase (anyone with the secret link sees that one receipt). Demo mode works inside this browser only. */
import type { Branch, Enrollment, Payment, Settings, Student } from '../types';
import { cloudEnabled } from './supabase/client';
import * as api from './supabase/api';
import { receiptBreakdown } from './demo/selectors';
import { DEMO_DB_KEY } from './photoLinks';

export type ReceiptData = ReturnType<typeof receiptBreakdown> & { inst: Settings['institution']; by: string };
const LINKS = 'na-receipt-links';
const readLinks = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(LINKS) || '{}'); } catch { return {}; } };

export const receiptUrl = (token: string): string => `${window.location.origin}/r/${token}`;

export async function createReceiptLink(paymentId: string, branch: Branch): Promise<string> {
  if (cloudEnabled) return api.createReceiptLink(paymentId, branch);
  const links = readLinks(); const have = Object.entries(links).find(([, id]) => id === paymentId);
  if (have) return have[0];
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '');
  links[token] = paymentId; localStorage.setItem(LINKS, JSON.stringify(links));
  return token;
}

const bare = (v: unknown): string => { const s = String(v ?? ''); const i = s.indexOf(':'); return i >= 0 ? s.slice(i + 1) : s; };
const n = (v: unknown): number => Number(v ?? 0);

export async function loadReceipt(token: string): Promise<ReceiptData | null> {
  if (!cloudEnabled) {
    const id = readLinks()[token]; if (!id) return null;
    const db = JSON.parse(localStorage.getItem(DEMO_DB_KEY) || 'null'); if (!db || !db.payments?.some((p: Payment) => p.id === id)) return null;
    const by = db.staff?.find((s: { id: string; name: string }) => s.id === db.payments.find((p: Payment) => p.id === id)?.collectedBy)?.name ?? '';
    return { ...receiptBreakdown(db, id), inst: db.settings.institution, by };
  }
  const d = await api.getReceiptRaw(token); if (!d) return null;
  const p = d.payment as Record<string, unknown>; const s = d.student as Record<string, unknown>; const e = d.enrollment as Record<string, unknown>;
  const payment = { id: '', receiptNo: bare(p.receipt_no), studentId: bare(s.id), enrollmentId: '', amount: n(p.amount), date: String(p.date ?? ''), method: p.method as Payment['method'], ref: String(p.ref ?? ''), feeMonth: String(p.fee_month ?? ''), notes: '', collectedBy: '', createdAt: String(p.created_at ?? ''), period: p.period ? String(p.period) : undefined, kind: (p.kind as Payment['kind']) ?? undefined } as Payment;
  const student = { id: bare(s.id), name: String(s.name ?? ''), mobile: String(s.mobile ?? '') } as Student;
  const enrollment = { deskId: bare(e.desk_id), category: e.category, slot: e.slot, validTill: String(e.valid_till ?? ''), regFee: n(e.reg_fee), deposit: n(e.deposit), imported: e.imported === true, totalFees: n(d.total) } as unknown as Enrollment;
  return { payment, enrollment, student, total: n(d.total), previous: n(d.previous), current: payment.amount, balance: n(d.balance), inst: d.institution as Settings['institution'], by: String(d.collector ?? '') };
}
