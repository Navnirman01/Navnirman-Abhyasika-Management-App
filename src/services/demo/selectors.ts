import type { Category, DB, Desk, DeskStatus, Enrollment, Reservation, Student } from '../../types';
import { todayStr } from '../../utils/format';

export interface DeskInfo { desk: Desk; status: DeskStatus; enrollments: Enrollment[]; reservation?: Reservation; }

export const activeEnrollments = (db: DB) => db.enrollments.filter(e => e.active);
export const studentById = (db: DB, id: string): Student | undefined => db.students.find(s => s.id === id);
export const staffName = (db: DB, id?: string): string => db.staff.find(s => s.id === id)?.name ?? '—';
/** Who gets the credit for a record: nobody when it was migrated from the old records. */
export const creditName = (db: DB, id: string | undefined, imported?: boolean): string => (imported ? 'Imported' : staffName(db, id));
/** Admission date (DOA) of the student's current admission: the earliest enrollment start. Deposit refund counts 3 months from it. */
export const admissionDate = (db: DB, studentId: string): string =>
  db.enrollments.filter(e => e.studentId === studentId).map(e => e.startDate).sort()[0] ?? db.students.find(s => s.id === studentId)?.createdAt.slice(0, 10) ?? '';
export const activeEnrollmentOf =(db: DB, studentId: string): Enrollment | undefined =>
  db.enrollments.find(e => e.studentId === studentId && e.active);

export function deskInfoMap(db: DB): Map<string, DeskInfo> {
  const today = todayStr();
  const m = new Map<string, DeskInfo>();
  for (const d of db.desks) m.set(d.id, { desk: d, status: d.maintenance ? 'maintenance' : 'available', enrollments: [] });
  for (const e of db.enrollments) if (e.active) {
    const i = m.get(e.deskId); if (i) { i.enrollments.push(e); if (!i.desk.maintenance) i.status = 'occupied'; }
  }
  for (const r of db.reservations) if (r.status === 'active' && r.until >= today) {
    const i = m.get(r.deskId); if (i && i.status === 'available') { i.status = 'reserved'; i.reservation = r; }
  }
  return m;
}

export interface Counts { total: number; occupied: number; available: number; reserved: number; maintenance: number; pct: number; }
export function countDesks(infos: DeskInfo[]): Counts {
  const c: Counts = { total: infos.length, occupied: 0, available: 0, reserved: 0, maintenance: 0, pct: 0 };
  infos.forEach(i => { c[i.status]++; });
  c.pct = c.total ? Math.round((c.occupied / c.total) * 100) : 0;
  return c;
}
export const categoryInfos = (map: Map<string, DeskInfo>, c: Category): DeskInfo[] =>
  [...map.values()].filter(i => i.desk.category === c).sort((a, b) => a.desk.number - b.desk.number);

export type PayStatus = 'Paid' | 'Partially Paid' | 'Pending';
export const payStatus = (total: number, paid: number): PayStatus => (total > 0 && paid >= total ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Pending');

export function enrollmentFin(db: DB, enrollmentId: string) {
  const e = db.enrollments.find(x => x.id === enrollmentId);
  const paid = db.payments.filter(p => p.enrollmentId === enrollmentId).reduce((a, p) => a + p.amount, 0);
  const total = e?.totalFees ?? 0;
  return { total, paid, pending: Math.max(0, total - paid), status: payStatus(total, paid) };
}
export function studentFin(db: DB, studentId: string) {
  const total = db.enrollments.filter(e => e.studentId === studentId).reduce((a, e) => a + e.totalFees, 0);
  const paid = db.payments.filter(p => p.studentId === studentId).reduce((a, p) => a + p.amount, 0);
  return { total, paid, pending: Math.max(0, total - paid), status: payStatus(total, paid) };
}
/** Details for a receipt: amounts before this payment for the same enrolment. */
export function receiptBreakdown(db: DB, paymentId: string) {
  const p = db.payments.find(x => x.id === paymentId)!;
  const e = db.enrollments.find(x => x.id === p.enrollmentId);
  const prior = db.payments.filter(x => x.enrollmentId === p.enrollmentId && (x.createdAt < p.createdAt || (x.createdAt === p.createdAt && x.id < p.id)))
    .reduce((a, x) => a + x.amount, 0);
  const total = e?.totalFees ?? 0;
  return { payment: p, enrollment: e, student: studentById(db, p.studentId), total, previous: prior, current: p.amount, balance: Math.max(0, total - prior - p.amount) };
}
