import type { Category, DB, Enrollment, Expense, FeePlan, Payment, PayMethod, Reservation, Role, Settings, Slot, Student } from '../../types';
import { addMonths, fmtDate, CATEGORY_LABEL, isMobile, slotsConflict, SLOT_NAME, todayStr, uid } from '../../utils/format';
import { buildDesks, CATEGORIES } from '../../utils/desks';
import { deskInfoMap, enrollmentFin, activeEnrollmentOf } from './selectors';
import { cleanFees, monthlyFee, moveDifference } from '../../utils/fees';

export type Result<T> = { db: DB; result: T };
const fail = (m: string): never => { throw new Error(m); };

const addLog = (db: DB, by: string, action: string, desc: string, studentId?: string): DB => ({
  ...db, logs: [{ id: uid('LOG'), staffId: by, action, desc, studentId, at: new Date().toISOString() }, ...db.logs].slice(0, 500),
});
const nextSeq = (ids: string[], prefix: string, pad: number): string => {
  const max = ids.filter(i => i.startsWith(prefix)).reduce((m, i) => Math.max(m, parseInt(i.slice(prefix.length), 10) || 0), 0);
  return prefix + String(max + 1).padStart(pad, '0');
};
const year = () => String(new Date().getFullYear());

export interface StudentInput {
  name: string; father: string; mother: string; mobile: string; altMobile: string; email: string; address: string;
  dob: string; photo: string; gender: 'M' | 'F'; education: string; aadhaar: string;
}
export function validateStudent(s: StudentInput): string | null {
  if (s.name.trim().length < 3) return 'Enter the full name of the student.';
  if (!isMobile(s.mobile)) return 'Enter a valid 10-digit mobile number.';
  if (s.altMobile && !isMobile(s.altMobile)) return 'Alternate mobile number is invalid.';
  if (s.aadhaar && !/^\d{12}$/.test(s.aadhaar)) return 'Aadhaar number must be exactly 12 digits.';
  if (s.email && !/^\S+@\S+\.\S+$/.test(s.email)) return 'Email address is invalid.';
  return null;
}

export function addStudent(db: DB, by: string, s: StudentInput): Result<Student> {
  const err = validateStudent(s); if (err) fail(err);
  if (db.students.some(x => x.active && x.mobile === s.mobile && x.name.toLowerCase() === s.name.trim().toLowerCase()))
    fail('A student with the same name and mobile number already exists.');
  const student: Student = { ...s, name: s.name.trim(), id: nextSeq(db.students.map(x => x.id), `STU${year()}`, 3), active: true, createdBy: by, createdAt: new Date().toISOString() };
  return { db: addLog({ ...db, students: [student, ...db.students] }, by, 'Student Added', `Added student ${student.name} (${student.id})`, student.id), result: student };
}
/** Bulk import of student profiles (no desk / fees). Rows must already be validated; duplicates are skipped. */
/** Adds a plain entry to the activity log (sign in / sign out …). */
export function logEvent(db: DB, by: string, action: string, desc: string): Result<void> {
  return { db: addLog(db, by, action, desc), result: undefined };
}
export function importStudents(db: DB, by: string, rows: (StudentInput & { createdAt?: string })[]): Result<{ added: number; skipped: number }> {
  const seen = new Set(db.students.filter(x => x.active).map(x => x.mobile + '|' + x.name.toLowerCase()));
  const prefix = `STU${year()}`;
  let seq = db.students.filter(x => x.id.startsWith(prefix)).reduce((m, x) => Math.max(m, parseInt(x.id.slice(prefix.length), 10) || 0), 0);
  const added: Student[] = []; let skipped = 0;
  for (const r of rows) {
    const key = r.mobile + '|' + r.name.trim().toLowerCase();
    if (validateStudent(r) || seen.has(key)) { skipped++; continue; }
    seen.add(key); seq++;
    const { createdAt, ...rest } = r;
    added.push({ ...rest, name: r.name.trim(), id: prefix + String(seq).padStart(3, '0'), active: true, imported: true, createdBy: by, createdAt: createdAt || new Date().toISOString() });
  }
  if (!added.length) return { db, result: { added: 0, skipped } };
  return { db: addLog({ ...db, students: [...added.reverse(), ...db.students] }, by, 'Students Imported', `Imported ${added.length} students from Excel${skipped ? ` (${skipped} skipped)` : ''} — not credited to anyone until enrolled`), result: { added: added.length, skipped } };
}
export function updateStudent(db: DB, by: string, id: string, s: StudentInput): Result<Student> {
  const err = validateStudent(s); if (err) fail(err);
  const cur = db.students.find(x => x.id === id) ?? fail('Student not found.');
  const next = { ...cur, ...s, name: s.name.trim() };
  return { db: addLog({ ...db, students: db.students.map(x => (x.id === id ? next : x)) }, by, 'Student Updated', `Updated profile of ${next.name}`, id), result: next };
}
export function removeStudentPhoto(db: DB, by: string, id: string): Result<void> {
  const st = db.students.find(x => x.id === id) ?? fail('Student not found.');
  if (!st.photo) fail('This student has no photo.');
  return { db: addLog({ ...db, students: db.students.map(x => (x.id === id ? { ...x, photo: '' } : x)) }, by, 'Photo Deleted', `Deleted the photo of ${st.name}`, id), result: undefined };
}
function needAdmin(db: DB, by: string) { if (db.staff.find(x => x.id === by)?.role !== 'Super Admin') fail('Only the Super Admin can delete records.'); }
/** Delete a student for good (hidden everywhere). Their desk is freed; payments, receipts and reports keep the money history. */
export function deleteStudent(db: DB, by: string, id: string): Result<true> {
  needAdmin(db, by);
  const st = db.students.find(x => x.id === id) ?? fail('Student not found.');
  const at = todayStr();
  const next: DB = { ...db, students: db.students.map(x => (x.id === id ? { ...x, active: false, deleted: true } : x)),
    enrollments: db.enrollments.map(e => (e.studentId === id ? { ...e, active: false, deleted: true, endedAt: e.endedAt ?? at, releaseReason: e.releaseReason ?? 'Student deleted' } : e)) };
  return { db: addLog(next, by, 'Student Deleted', `Deleted student ${st.name} (${st.id}). Fee records and receipts are kept.`, id), result: true };
}
/** Delete one enrollment (e.g. made by mistake): hidden from lists, desk freed, its payments / receipts are kept. */
export function deleteEnrollment(db: DB, by: string, enrId: string): Result<void> {
  needAdmin(db, by);
  const e = db.enrollments.find(x => x.id === enrId) ?? fail('Enrollment not found.');
  const st = db.students.find(s => s.id === e.studentId);
  const next: DB = { ...db, enrollments: db.enrollments.map(x => (x.id === enrId ? { ...x, active: false, deleted: true, endedAt: x.endedAt ?? todayStr(), releaseReason: x.releaseReason ?? 'Enrollment deleted' } : x)) };
  return { db: addLog(next, by, 'Enrollment Deleted', `Deleted enrollment ${e.id}${e.deskId ? ` (desk ${e.deskId})` : ''} of ${st?.name ?? e.studentId}. Fee records and receipts are kept.`, e.studentId), result: undefined };
}
export function setStudentActive(db: DB, by: string, id: string, active: boolean, refundDeposit?: boolean): Result<true> {
  const st = db.students.find(x => x.id === id) ?? fail('Student not found.');
  let next: DB = { ...db, students: db.students.map(x => (x.id === id ? { ...x, active, ...(active ? { cancelledOn: undefined, refund: undefined } : { cancelledOn: todayStr(), ...(refundDeposit === undefined ? {} : { refund: refundDeposit ? String((lastDeposit(db, id)) / 100) : 'Forfeited' }) }) } : x)) };
  if (!active) {
    const e = activeEnrollmentOf(db, id);
    if (e) next = { ...next, enrollments: next.enrollments.map(x => (x.id === e.id ? { ...x, active: false, endedAt: todayStr() } : x)) };
  }
  return { db: addLog(next, by, active ? 'Student Activated' : 'Student Deactivated', `${st.name} ${active ? 'activated' : 'deactivated and desk released'}${!active && refundDeposit !== undefined ? (refundDeposit ? ' · deposit ₹' + lastDeposit(db, id) / 100 + ' returned' : ' · deposit forfeited') : ''}`, id), result: true };
}

/** Deposit held for a student (from the latest enrollment, paise). */
export const lastDeposit = (db: DB, studentId: string): number => db.enrollments.filter(e => e.studentId === studentId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.deposit ?? 0;
const penaltyNotes = (notes: string, amount: number, reason: string): string => (notes ? notes + ' | ' : '') + `Penalty ₹${amount / 100} (${reason}) on ${todayStr()}`;
/** Charge a penalty (broken chair, damage, late fee …). It is added to the fees so it shows as pending and is collected like any fee; "collectNow" records the payment at once. */
export function addPenalty(db: DB, by: string, enrId: string, p: { amount: number; reason: string; collectNow?: { method: PayMethod; ref: string } }): Result<{ payment?: Payment }> {
  const e = db.enrollments.find(x => x.id === enrId) ?? fail('Enrollment not found.');
  const st = db.students.find(x => x.id === e.studentId) ?? fail('Student not found.');
  if (!(p.amount > 0)) fail('Penalty amount must be greater than zero.');
  if (!p.reason.trim()) fail('Enter the reason for the penalty.');
  let cur: DB = { ...db, enrollments: db.enrollments.map(x => (x.id === enrId ? { ...x, totalFees: x.totalFees + p.amount, notes: penaltyNotes(x.notes, p.amount, p.reason.trim()) } : x)) };
  cur = addLog(cur, by, 'Penalty Added', `Penalty ₹${p.amount / 100} for ${st.name}: ${p.reason.trim()}`, st.id);
  let payment: Payment | undefined;
  if (p.collectNow) { const pr = recordPayment(cur, by, { studentId: st.id, enrollmentId: e.id, amount: p.amount, date: todayStr(), method: p.collectNow.method, ref: p.collectNow.ref, feeMonth: todayStr().slice(0, 7), notes: `Penalty: ${p.reason.trim()}`, kind: 'instalment' }); cur = pr.db; payment = pr.result; }
  return { db: cur, result: { payment } };
}

/** deskId '' = admitted without a desk (fee ₹500 a month); the student can be given a desk later with moveToDesk(). */
export interface AssignInput { studentId: string; deskId: string; slot: Slot; planId: string; totalFees: number; startDate: string; validTill: string; notes?: string; reservationId?: string; regFee?: number; deposit?: number; target?: string; }

function checkDeskFree(db: DB, deskId: string, slot: Slot, reservationId?: string, ignoreEnrollment?: string) {
  const info = deskInfoMap(db).get(deskId) ?? fail('Desk does not exist.');
  if (info.desk.maintenance) fail(`Desk ${deskId} is under maintenance.`);
  if (info.status === 'reserved' && info.reservation?.id !== reservationId) fail(`Desk ${deskId} is reserved. Cancel or convert the reservation first.`);
  const clash = info.enrollments.find(e => e.id !== ignoreEnrollment && slotsConflict(e.slot, slot));
  if (clash) fail(`Desk ${deskId} is already occupied for the ${SLOT_NAME[clash.slot]} slot.`);
  return info;
}

export function assignDesk(db: DB, by: string, a: AssignInput): Result<Enrollment> {
  const st = db.students.find(s => s.id === a.studentId) ?? fail('Select a student.');
  if (!st.active) fail('This student is deactivated.');
  if (activeEnrollmentOf(db, st.id)) fail(`${st.name} already has an active desk assignment.`);
  if (!a.planId) fail('Select a fee plan.');
  if (a.totalFees <= 0) fail('Total fees must be greater than zero.');
  if (a.validTill < a.startDate) fail('Validity date cannot be before the start date.');
  const info = a.deskId ? checkDeskFree(db, a.deskId, a.slot, a.reservationId) : undefined;
  const en: Enrollment = {
    id: nextSeq(db.enrollments.map(e => e.id), `ENR${year()}`, 4), studentId: st.id, deskId: a.deskId, category: info?.desk.category ?? 'general', regFee: a.regFee ?? 0, deposit: a.deposit ?? 0, ...(a.target?.trim() ? { target: a.target.trim() } : {}),
    slot: a.slot, planId: a.planId, totalFees: a.totalFees, startDate: a.startDate, validTill: a.validTill, active: true,
    notes: a.notes ?? '', createdBy: by, createdAt: new Date().toISOString(), deskAssignedBy: by,
  };
  let next: DB = { ...db, enrollments: [en, ...db.enrollments] };
  if (a.reservationId) next = { ...next, reservations: next.reservations.map(r => (r.id === a.reservationId ? { ...r, status: 'converted' } : r)) };
  return { db: addLog(next, by, 'Desk Assigned', a.deskId ? `Assigned ${a.deskId} (${SLOT_NAME[a.slot]}) to ${st.name}` : `${st.name} admitted without a desk (waiting for a desk)`, st.id), result: en };
}
export function updateAssignment(db: DB, by: string, enrId: string, p: { slot: Slot; validTill: string; totalFees: number }): Result<void> {
  const e = db.enrollments.find(x => x.id === enrId) ?? fail('Enrollment not found.');
  if (p.validTill < e.startDate) fail('Validity date cannot be before the start date.');
  if (p.totalFees <= 0) fail('Total fees must be greater than zero.');
  if (e.deskId) checkDeskFree(db, e.deskId, p.slot, undefined, e.id);
  const paid = enrollmentFin(db, enrId).paid;
  if (p.totalFees < paid) fail('Total fees cannot be lower than the amount already paid.');
  const st = db.students.find(s => s.id === e.studentId);
  return { db: addLog({ ...db, enrollments: db.enrollments.map(x => (x.id === enrId ? { ...x, ...p, deskAssignedBy: by } : x)) }, by, 'Assignment Edited', `Edited assignment of ${e.deskId} for ${st?.name}`, e.studentId), result: undefined };
}
/** Give a desk to a student who was admitted without one. The fee follows the desk's tariff: the monthly difference for the days left is added. */
export function moveToDesk(db: DB, by: string, enrId: string, deskId: string): Result<Enrollment> {
  const e = db.enrollments.find(x => x.id === enrId && x.active) ?? fail('Enrollment not found.');
  if (e.deskId) fail('This student already has a desk.');
  const st = db.students.find(s => s.id === e.studentId) ?? fail('Student not found.');
  const info = checkDeskFree(db, deskId, e.slot);
  if (info.desk.category === 'girls' && st.gender !== 'F') fail('Girls desks are for female students.');
  const diff = moveDifference(monthlyFee(''), monthlyFee(deskId) || monthlyFee(''), todayStr() > e.startDate ? todayStr() : e.startDate, e.validTill);
  const next: Enrollment = { ...e, deskId, category: info.desk.category, totalFees: Math.max(0, e.totalFees + diff), deskAssignedBy: by };
  return { db: addLog({ ...db, enrollments: db.enrollments.map(x => (x.id === e.id ? next : x)) }, by, 'Desk Assigned', `Assigned ${deskId} to ${st.name}, who was waiting without a desk (fee ${diff >= 0 ? '+' : '−'}₹${Math.abs(diff) / 100} for this period)`, st.id), result: next };
}
export function releaseDesk(db: DB, by: string, enrId: string, opt: { reason?: string; date?: string } = {}): Result<void> {
  const e = db.enrollments.find(x => x.id === enrId) ?? fail('Enrollment not found.');
  const st = db.students.find(s => s.id === e.studentId);
  return { db: addLog({ ...db, enrollments: db.enrollments.map(x => (x.id === enrId ? { ...x, active: false, endedAt: opt.date || todayStr(), releaseReason: opt.reason ?? '', releasedBy: by } : x)) }, by, 'Desk Released', `Released desk ${e.deskId} from ${st?.name}${opt.reason ? ` — ${opt.reason}` : ''}. Student record kept.`, e.studentId), result: undefined };
}
export function setMaintenance(db: DB, by: string, deskId: string, on: boolean): Result<void> {
  const info = deskInfoMap(db).get(deskId) ?? fail('Desk not found.');
  if (on && info.enrollments.length) fail('Release the student from this desk before marking it for maintenance.');
  if (on && info.reservation) fail('Cancel the reservation before marking it for maintenance.');
  return { db: addLog({ ...db, desks: db.desks.map(d => (d.id === deskId ? { ...d, maintenance: on } : d)) }, by, on ? 'Desk Maintenance' : 'Desk Restored', `Desk ${deskId} ${on ? 'marked under maintenance' : 'set to Available'}`), result: undefined };
}

export function reserveDesk(db: DB, by: string, p: { deskId: string; name: string; mobile: string; until: string; note: string }): Result<Reservation> {
  if (p.name.trim().length < 3) fail('Enter the name of the person reserving.');
  if (!isMobile(p.mobile)) fail('Enter a valid 10-digit mobile number.');
  if (p.until < todayStr()) fail(p.deskId ? 'Hold-until date cannot be in the past.' : 'Expected admission date cannot be in the past.');
  if (p.deskId) { const info = deskInfoMap(db).get(p.deskId) ?? fail('Desk not found.'); if (info.status !== 'available') fail(`Desk ${p.deskId} is not available for reservation.`); }
  else if (db.reservations.some(x => x.status === 'active' && !x.deskId && x.mobile === p.mobile)) fail('An enquiry with this mobile number is already saved.');
  const r: Reservation = { ...p, name: p.name.trim(), id: nextSeq(db.reservations.map(x => x.id), `RSV${year()}`, 3), status: 'active', createdBy: by, createdAt: new Date().toISOString() };
  return { db: addLog({ ...db, reservations: [r, ...db.reservations] }, by, p.deskId ? 'Desk Reserved' : 'Enquiry Saved', p.deskId ? `${p.deskId} reserved for ${r.name}` : `Enquiry saved for ${r.name} (future admission)`), result: r };
}
export function cancelReservation(db: DB, by: string, id: string): Result<void> {
  const r = db.reservations.find(x => x.id === id) ?? fail('Reservation not found.');
  return { db: addLog({ ...db, reservations: db.reservations.map(x => (x.id === id ? { ...x, status: 'cancelled' } : x)) }, by, r.deskId ? 'Reservation Cancelled' : 'Enquiry Removed', r.deskId ? `Cancelled reservation of ${r.deskId} (${r.name})` : `Removed enquiry of ${r.name}`), result: undefined };
}

export interface PaymentInput { studentId: string; enrollmentId: string; amount: number; date: string; method: PayMethod; ref: string; feeMonth: string; notes: string; period?: string; kind?: Payment['kind']; }
export function recordPayment(db: DB, by: string, p: PaymentInput): Result<Payment> {
  const st = db.students.find(s => s.id === p.studentId) ?? fail('Select a student.');
  const en = db.enrollments.find(e => e.id === p.enrollmentId && e.studentId === p.studentId) ?? fail('Select an enrollment.');
  if (!(p.amount > 0)) fail('Payment amount must be greater than zero.');
  if (p.date > todayStr()) fail('Payment date cannot be in the future.');
  if (!p.feeMonth) fail('Select the fee month.');
  if (p.method !== 'Cash' && !p.ref.trim()) fail('Transaction reference is required for non-cash payments.');
  const fin = enrollmentFin(db, en.id);
  if (p.amount > fin.pending) fail(`Amount exceeds the pending balance of ₹${fin.pending / 100}.`);
  const dup = db.payments.find(x => x.enrollmentId === en.id && x.amount === p.amount && x.date === p.date && x.method === p.method && x.period === p.period && Date.now() - new Date(x.createdAt).getTime() < 60000);
  if (dup) fail(`A payment with identical details was just recorded (${dup.receiptNo}). Duplicate blocked.`);
  const y = p.date.slice(0, 4);
  const seq = nextSeq(db.payments.map(x => x.id), `PAY${y}`, 4);
  const num = seq.slice(`PAY${y}`.length);
  const pay: Payment = { ...p, kind: p.kind ?? 'instalment', id: seq, receiptNo: `${db.settings.receiptPrefix}${y}${num}`, collectedBy: by, createdAt: new Date().toISOString() };
  return { db: addLog({ ...db, payments: [pay, ...db.payments] }, by, 'Payment Collected', `Collected ₹${p.amount / 100} from ${st.name} (${pay.receiptNo})`, st.id), result: pay };
}

export interface RenewInput { enrollmentId: string; planId: string; start: string; validTill: string; fees: number; payNow: number; date: string; method: PayMethod; ref: string; notes: string; penalty?: number; penaltyNote?: string; }
/** Extend an active enrollment by another period (e.g. month 2), add its fee, and optionally collect payment in one step. */
export function renewEnrollment(db: DB, by: string, r: RenewInput): Result<{ payment?: Payment }> {
  const en = db.enrollments.find(e => e.id === r.enrollmentId) ?? fail('Enrollment not found.');
  if (!en.active) fail('This desk assignment has ended. Enroll the student again instead of renewing.');
  const st = db.students.find(s => s.id === en.studentId);
  if (!st || !st.active) return fail('This student is deactivated.');
  if (!r.planId) fail('Select a fee plan.');
  if (!(r.fees > 0)) fail('Fee for the new period must be greater than zero.');
  if (r.start < en.startDate) fail('New period cannot start before the original enrollment date.');
  if (r.validTill <= en.validTill) fail(`New validity must be after the current validity (${en.validTill}).`);
  if (r.payNow < 0) fail('Payment cannot be negative.');
  const before = enrollmentFin(db, en.id);
  const pen = r.penalty ?? 0; if (pen < 0) fail('Penalty cannot be negative.');
  if (r.payNow > before.pending + r.fees + pen) fail('Payment exceeds the total amount due.');
  const renewal = { id: uid('RN'), date: todayStr(), planId: r.planId, from: r.start, to: r.validTill, fees: r.fees, by };
  let cur: DB = { ...db, enrollments: db.enrollments.map(e => (e.id === en.id ? { ...e, planId: r.planId, totalFees: e.totalFees + r.fees + pen, notes: pen ? penaltyNotes(e.notes, pen, r.penaltyNote || 'Late fee') : e.notes, validTill: r.validTill, renewals: [...(e.renewals ?? []), renewal] } : e)) };
  cur = addLog(cur, by, 'Enrollment Renewed', `${st.name} renewed ${en.deskId || 'without desk'} for ${fmtDate(r.start)} – ${fmtDate(r.validTill)} (₹${r.fees / 100})${pen ? ' + penalty ₹' + pen / 100 + ' (' + (r.penaltyNote || 'Late fee') + ')' : ''}`, en.studentId);
  let payment: Payment | undefined;
  if (r.payNow > 0) {
    const period = `${fmtDate(r.start)} – ${fmtDate(r.validTill)}`;
    const pr = recordPayment(cur, by, { studentId: en.studentId, enrollmentId: en.id, amount: r.payNow, date: r.date, method: r.method, ref: r.ref, feeMonth: r.start.slice(0, 7), notes: r.notes || 'Renewal payment', period, kind: 'renewal' });
    cur = pr.db; payment = pr.result;
  }
  return { db: cur, result: { payment } };
}

export interface EnrollInput { regFee?: number; deposit?: number; target?: string; student: StudentInput; existingStudentId?: string; deskId: string; slot: Slot; planId: string; totalFees: number; startDate: string; validTill: string; initialPayment: number; method: PayMethod; ref: string; notes: string; reservationId?: string; }
export function enrollStudent(db: DB, by: string, i: EnrollInput): Result<{ student: Student; enrollment: Enrollment; payment?: Payment }> {
  let cur = db; let student: Student;
  if (i.existingStudentId) student = db.students.find(s => s.id === i.existingStudentId) ?? fail('Student not found.');
  else { const r = addStudent(cur, by, i.student); cur = r.db; student = r.result; }
  if (i.initialPayment < 0) fail('Initial payment cannot be negative.');
  if (i.initialPayment > i.totalFees) fail('Initial payment cannot exceed total fees.');
  const a = assignDesk(cur, by, { studentId: student.id, deskId: i.deskId, slot: i.slot, planId: i.planId, totalFees: i.totalFees, startDate: i.startDate, validTill: i.validTill, notes: i.notes, reservationId: i.reservationId, regFee: i.regFee, deposit: i.deposit, target: i.target });
  cur = a.db;
  cur = addLog(cur, by, 'Admission Created', `Admission created for ${student.name} — ${i.deskId ? 'desk ' + i.deskId : 'no desk yet'}`, student.id);
  let payment: Payment | undefined;
  if (i.initialPayment > 0) {
    const pr = recordPayment(cur, by, { studentId: student.id, enrollmentId: a.result.id, amount: i.initialPayment, date: i.startDate > todayStr() ? todayStr() : i.startDate, method: i.method, ref: i.ref, feeMonth: i.startDate.slice(0, 7), notes: 'Initial payment', kind: 'admission' });
    cur = pr.db; payment = pr.result;
  }
  return { db: cur, result: { student, enrollment: a.result, payment } };
}

export type ExpenseInput = Omit<Expense, 'id' | 'addedBy'>;
export function saveExpense(db: DB, by: string, e: ExpenseInput, id?: string): Result<void> {
  if (!(e.amount > 0)) fail('Amount must be greater than zero.');
  if (!e.date) fail('Select a date.');
  if (!e.description.trim()) fail('Enter a description.');
  const list = id ? db.expenses.map(x => (x.id === id ? { ...x, ...e } : x)) : [{ ...e, id: nextSeq(db.expenses.map(x => x.id), 'EXP', 4), addedBy: by }, ...db.expenses];
  return { db: addLog({ ...db, expenses: list }, by, id ? 'Expense Edited' : 'Expense Added', `${e.category}: ₹${e.amount / 100} — ${e.description}`), result: undefined };
}
export function deleteExpense(db: DB, by: string, id: string): Result<void> {
  const e = db.expenses.find(x => x.id === id) ?? fail('Expense not found.');
  return { db: addLog({ ...db, expenses: db.expenses.filter(x => x.id !== id) }, by, 'Expense Deleted', `${e.category}: ₹${e.amount / 100} deleted`), result: undefined };
}

export function updateSettings(db: DB, by: string, s: Settings): Result<void> {
  const total = s.desks.general + s.desks.mpsc + s.desks.girls;
  if (total < 1) fail('Total desks must be at least 1.');
  if (s.desks.sections < 1 || s.desks.sections > 6) fail('Sections must be between 1 and 6.');
  const map = deskInfoMap(db);
  for (const c of CATEGORIES) {
    const keepNums = s.desks[c];
    const lost = [...map.values()].filter(i => i.desk.category === c && i.desk.number > keepNums && (i.enrollments.length || i.reservation));
    if (lost.length) fail(`Cannot reduce ${CATEGORY_LABEL[c as Category]} desks: ${lost.map(l => l.desk.id).join(', ')} are in use.`);
  }
  if (s.fees && !cleanFees(s.fees)) fail('Every fee must be a valid amount (seat fees above zero).');
  if (s.plans.some(p => !p.name.trim() || p.months < 1 || p.price <= 0)) fail('Every fee plan needs a name, duration and a price.');
  return { db: addLog({ ...db, settings: s, desks: buildDesks(s.desks, db.desks) }, by, 'Settings Updated', 'Application settings updated'), result: undefined };
}
export function updateStaff(db: DB, by: string, id: string, p: { name: string; role: Role; active?: boolean }): Result<void> {
  if (p.name.trim().length < 3) fail('Enter a valid staff name.');
  return { db: addLog({ ...db, staff: db.staff.map(s => (s.id === id ? { ...s, ...p, name: p.name.trim() } : s)) }, by, 'Staff Updated', `Updated staff profile ${p.name}`), result: undefined };
}
export const planEnd = (start: string, plan?: FeePlan): string => addMonths(start, plan?.months ?? 1);


