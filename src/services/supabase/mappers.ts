import { supabase } from './client';
import { cleanFees } from '../../utils/fees';
import type { Branch, Desk, Enrollment, Expense, LogEntry, Payment, Renewal, Reservation, Staff, Student, Settings } from '../../types';

export type Row = Record<string, unknown>;
const s = (v: unknown): string => (v == null ? '' : String(v));
const iso = (v: unknown): string => (v ? new Date(String(v)).toISOString() : new Date().toISOString());
const n = (v: unknown): number => Number(v ?? 0);

// ---- staff ----
export const staffFrom = (r: Row): Staff => ({ id: s(r.id), name: s(r.name), role: r.role as Staff['role'], phone: s(r.phone), active: r.active !== false });
export const staffTo = (x: Staff): Row => ({ id: x.id, name: x.name, role: x.role, phone: x.phone, active: x.active !== false });

// ---- settings ----
export const settingsFrom = (r: Row, dark: boolean): Settings => ({
  institution: r.institution as Settings['institution'], desks: r.desks as Settings['desks'], plans: r.plans as Settings['plans'],
  receiptPrefix: s(r.receipt_prefix) || 'RCP', dark, fees: cleanFees(r.fees) ?? undefined,
});
export const settingsTo = (x: Settings): Row => ({ institution: x.institution, desks: x.desks, plans: x.plans, receipt_prefix: x.receiptPrefix, ...(x.fees ? { fees: x.fees } : {}) }); // fees is sent only once edited, so the app works before database/fee-settings.sql is run

// ---- desks ----
export const deskFrom = (r: Row): Desk => ({ id: s(r.id), category: r.category as Desk['category'], number: n(r.number), section: s(r.section), maintenance: r.maintenance === true });
export const deskTo = (x: Desk): Row => ({ id: x.id, category: x.category, number: x.number, section: x.section, maintenance: x.maintenance });

// ---- photos: small files in Supabase Storage are saved as 'sp:<path>' and used in the app as a normal image URL ----
export const PHOTO_BUCKET = 'student-photos';
const photoBase = (): string => (supabase ? supabase.storage.from(PHOTO_BUCKET).getPublicUrl('x').data.publicUrl.slice(0, -1) : '');
export const photoFrom = (v: string): string => (v.startsWith('sp:') && supabase ? photoBase() + v.slice(3) : v);
export const photoTo = (v: string): string => { const b = photoBase(); return b && v.startsWith(b) ? 'sp:' + v.slice(b.length) : v; };

// ---- students ----
export const studentFrom = (r: Row): Student => ({
  id: s(r.id), name: s(r.name), father: s(r.father), mother: s(r.mother), mobile: s(r.mobile), altMobile: s(r.alt_mobile),
  email: s(r.email), address: s(r.address), dob: s(r.dob), photo: photoFrom(s(r.photo)), gender: (r.gender === 'F' ? 'F' : 'M'),
  education: s(r.education), aadhaar: s(r.aadhaar), active: r.active !== false, createdBy: s(r.created_by), createdAt: iso(r.created_at), imported: r.imported === true,
  cancelledOn: r.cancelled_on ? s(r.cancelled_on) : undefined, refund: r.refund ? s(r.refund) : undefined, remark: r.remark ? s(r.remark) : undefined, deleted: r.deleted === true,
});
export const studentTo = (x: Student): Row => ({
  id: x.id, name: x.name, father: x.father, mother: x.mother, mobile: x.mobile, alt_mobile: x.altMobile, email: x.email, address: x.address,
  dob: x.dob || null, photo: photoTo(x.photo), gender: x.gender, education: x.education ?? '', aadhaar: x.aadhaar ?? '', active: x.active,
  created_by: x.createdBy, created_at: x.createdAt, imported: !!x.imported,
  cancelled_on: x.cancelledOn || null, refund: x.refund ?? '', remark: x.remark ?? '',
  ...(x.deleted ? { deleted: true } : {}), // only sent once something is deleted, so the app keeps working before database/soft-delete.sql is run
});

// ---- enrollments (+ renewals) ----
export const enrollmentFrom = (r: Row, renewals: Renewal[]): Enrollment => ({
  id: s(r.id), studentId: s(r.student_id), deskId: r.desk_id ? s(r.desk_id) : '', category: r.category as Enrollment['category'], slot: r.slot as Enrollment['slot'],
  planId: s(r.plan_id), totalFees: n(r.total_fees), startDate: s(r.start_date), validTill: s(r.valid_till), active: r.active === true,
  endedAt: r.ended_at ? s(r.ended_at) : undefined, releaseReason: r.release_reason ? s(r.release_reason) : undefined,
  releasedBy: r.released_by ? s(r.released_by) : undefined, renewals: renewals.length ? renewals : undefined,
  notes: s(r.notes), createdBy: s(r.created_by), createdAt: iso(r.created_at), deskAssignedBy: s(r.desk_assigned_by), imported: r.imported === true, regFee: n(r.reg_fee), deposit: n(r.deposit), deleted: r.deleted === true, target: r.target ? s(r.target) : undefined,
});
export const enrollmentTo = (x: Enrollment): Row => ({
  id: x.id, student_id: x.studentId, desk_id: x.deskId || null, category: x.category, slot: x.slot, plan_id: x.planId, total_fees: x.totalFees,
  start_date: x.startDate, valid_till: x.validTill, active: x.active, ended_at: x.endedAt ?? null, release_reason: x.releaseReason ?? null,
  released_by: x.releasedBy ?? null, notes: x.notes ?? '', created_by: x.createdBy, created_at: x.createdAt, desk_assigned_by: x.deskAssignedBy, imported: !!x.imported, reg_fee: x.regFee ?? 0, deposit: x.deposit ?? 0,
  ...(x.deleted ? { deleted: true } : {}),
  ...(x.target ? { target: x.target } : {}), // only sent when filled, so the app keeps working before database/admission-links.sql is run
});
export const renewalFrom = (r: Row): Renewal => ({ id: s(r.id), date: s(r.renewed_on), planId: s(r.plan_id), from: s(r.from_date), to: s(r.to_date), fees: n(r.fees), by: s(r.by_staff) });
export const renewalTo = (x: Renewal, enrollmentId: string): Row => ({ id: x.id, enrollment_id: enrollmentId, renewed_on: x.date, plan_id: x.planId, from_date: x.from, to_date: x.to, fees: x.fees, by_staff: x.by });

// ---- payments ----
export const paymentFrom = (r: Row): Payment => ({
  id: s(r.id), receiptNo: s(r.receipt_no), studentId: s(r.student_id), enrollmentId: s(r.enrollment_id), amount: n(r.amount), date: s(r.pay_date),
  method: r.method as Payment['method'], ref: s(r.reference), feeMonth: s(r.fee_month), notes: s(r.notes), collectedBy: s(r.collected_by),
  createdAt: iso(r.created_at), period: r.period_label ? s(r.period_label) : undefined, kind: (r.kind as Payment['kind']) ?? undefined,
});
export const paymentTo = (x: Payment): Row => ({
  id: x.id, receipt_no: x.receiptNo, student_id: x.studentId, enrollment_id: x.enrollmentId, amount: x.amount, pay_date: x.date, method: x.method,
  reference: x.ref ?? '', fee_month: x.feeMonth ?? '', notes: x.notes ?? '', collected_by: x.collectedBy, created_at: x.createdAt,
  period_label: x.period ?? null, kind: x.kind ?? null,
});

// ---- reservations ----
export const reservationFrom = (r: Row): Reservation => ({
  id: s(r.id), deskId: s(r.desk_id), name: s(r.name), mobile: s(r.mobile), until: s(r.until_date), note: s(r.note),
  status: r.status as Reservation['status'], createdBy: s(r.created_by), createdAt: iso(r.created_at),
});
export const reservationTo = (x: Reservation): Row => ({
  id: x.id, desk_id: x.deskId || null, name: x.name, mobile: x.mobile, until_date: x.until, note: x.note ?? '', status: x.status, created_by: x.createdBy, created_at: x.createdAt,
});

// ---- expenses ----
export const expenseFrom = (r: Row): Expense => ({
  id: s(r.id), category: r.category as Expense['category'], amount: n(r.amount), date: s(r.exp_date), description: s(r.description), method: r.method as Expense['method'], addedBy: s(r.added_by),
});
export const expenseTo = (x: Expense): Row => ({ id: x.id, category: x.category, amount: x.amount, exp_date: x.date, description: x.description ?? '', method: x.method, added_by: x.addedBy });

// ---- activity log ----
export const logFrom = (r: Row): LogEntry => ({ id: s(r.id), staffId: s(r.staff_id), action: s(r.action), studentId: r.student_id ? s(r.student_id) : undefined, desc: s(r.description), at: iso(r.logged_at) });
export const logTo = (x: LogEntry): Row => ({ id: x.id, staff_id: x.staffId, action: x.action, student_id: x.studentId ?? null, description: x.desc, logged_at: x.at });

// ---- branches (shakha) ----
export const branchFrom = (r: Row): Branch => ({ id: s(r.id), name: s(r.name), key: s(r.key), layout: r.layout === 'plan107' ? 'plan107' : 'grid' });
