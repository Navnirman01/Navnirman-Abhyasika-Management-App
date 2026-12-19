import type { Branch, DB, Enrollment, Renewal } from '../../types';
import { DB_VERSION } from '../demo/seed';
import { supabase } from './client';
import * as M from './mappers';
import type { Row } from './mappers';

const sb = () => { if (!supabase) throw new Error('Supabase is not configured.'); return supabase; };
const DARK_KEY = 'na-dark';
export const readDark = (): boolean => { try { return localStorage.getItem(DARK_KEY) === '1'; } catch { return false; } };
export const saveDark = (v: boolean) => { try { localStorage.setItem(DARK_KEY, v ? '1' : '0'); } catch { /* ignore */ } };

const friendly = (e: { message?: string; code?: string; details?: string }): string => {
  const m = e.message ?? 'Request failed';
  if (e.code === '23505') return /receipt_no/.test(m + (e.details ?? '')) ? 'This receipt number already exists — another staff member saved a payment at the same time. Data was refreshed, please retry.' : 'This record already exists (someone else may have just added it). Data was refreshed.';
  if (e.code === '42501') return 'You do not have permission for this action.';
  if (e.code === '23503') return 'This record is linked to other records and cannot be changed.';
  return m;
};

// ---------------------------------------------------------------------------------------------
// Shakha (branch) separation.
// Every business table has a branch_id. The original branch keeps plain ids (G001, STU2026001 …);
// every other branch stores ids as "<branch key>:<id>" so ids never clash between branches.
// The app itself always sees the plain ids – prefixes are added / removed only here.
// ---------------------------------------------------------------------------------------------
const ID_COLS: Record<string, string[]> = {
  desks: ['id'], students: ['id'], enrollments: ['id', 'student_id', 'desk_id'], renewals: ['id', 'enrollment_id'],
  payments: ['id', 'receipt_no', 'student_id', 'enrollment_id'], reservations: ['id', 'desk_id'], expenses: ['id'], activity_logs: ['id', 'student_id'],
};
const pfxOf = (b: Branch) => (b.key ? b.key + ':' : '');
const toDb = (table: string, b: Branch) => (r: Row): Row => {
  const o: Row = { ...r, branch_id: b.id }; const p = pfxOf(b);
  if (p) for (const c of ID_COLS[table]) if (typeof o[c] === 'string' && o[c]) o[c] = p + (o[c] as string);
  return o;
};
const fromDb = (table: string, b: Branch) => (r: Row): Row => {
  const p = pfxOf(b); if (!p) return r;
  const o: Row = { ...r };
  for (const c of ID_COLS[table]) { const v = o[c]; if (typeof v === 'string' && v.startsWith(p)) o[c] = v.slice(p.length); }
  return o;
};

/** Fetch every row of a table (PostgREST returns max 1000 per request). */
async function fetchAll(table: string, order?: { col: string; asc: boolean }, branchId?: string, max = 20000): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < max; from += 1000) {
    let q = sb().from(table).select('*');
    if (branchId) q = q.eq('branch_id', branchId);
    q = q.range(from, from + 999);
    if (order) q = q.order(order.col, { ascending: order.asc });
    const { data, error } = await q;
    if (error) throw new Error(friendly(error));
    out.push(...(data as Row[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  return out;
}

export async function loadBranches(): Promise<Branch[]> {
  const rows = await fetchAll('branches', { col: 'created_at', asc: true });
  return rows.map(M.branchFrom);
}

/** Create a new Shakha with its own desks and settings (Super Admin only – enforced by the database). */
export async function createBranch(name: string, general: number, mpsc: number, girls: number): Promise<string> {
  const { data, error } = await sb().rpc('create_branch', { p_name: name, p_general: general, p_mpsc: mpsc, p_girls: girls });
  if (error) throw new Error(friendly(error));
  return String(data);
}

export async function createStaffUser(email: string, password: string, name: string, role: string): Promise<void> {
  const { error } = await sb().rpc('admin_create_staff', { p_email: email, p_password: password, p_name: name, p_role: role });
  if (error) throw new Error(friendly(error));
}
export async function setStaffPassword(id: string, password: string): Promise<void> {
  const { error } = await sb().rpc('admin_set_staff_password', { p_id: id, p_password: password });
  if (error) throw new Error(friendly(error));
}

export async function loadDb(b: Branch): Promise<DB> {
  const id = b.id; const F = (t: string) => fromDb(t, b);
  const [staff, settings, desks, students, enrollments, renewals, payments, reservations, expenses, logs] = await Promise.all([
    fetchAll('staff_profiles', { col: 'created_at', asc: true }), fetchAll('settings', undefined, id), fetchAll('desks', { col: 'id', asc: true }, id),
    fetchAll('students', { col: 'id', asc: true }, id), fetchAll('enrollments', { col: 'created_at', asc: true }, id), fetchAll('renewals', { col: 'renewed_on', asc: true }, id),
    fetchAll('payments', { col: 'created_at', asc: true }, id), fetchAll('reservations', { col: 'created_at', asc: true }, id), fetchAll('expenses', { col: 'exp_date', asc: true }, id),
    sb().from('activity_logs').select('*').eq('branch_id', id).order('logged_at', { ascending: false }).limit(500).then(r => { if (r.error) throw new Error(friendly(r.error)); return r.data as Row[]; }),
  ]);
  if (!settings[0]) throw new Error('This Shakha has no settings yet. Run the latest supabase/schema.sql in the Supabase SQL Editor.');
  const byEnr = new Map<string, Renewal[]>();
  for (const r of renewals.map(F('renewals'))) { const k = String(r.enrollment_id); (byEnr.get(k) ?? byEnr.set(k, []).get(k)!).push(M.renewalFrom(r)); }
  return {
    version: DB_VERSION,
    settings: M.settingsFrom(settings[0], readDark()),
    staff: staff.map(M.staffFrom), desks: desks.map(F('desks')).map(M.deskFrom), students: students.map(F('students')).map(M.studentFrom),
    enrollments: enrollments.map(F('enrollments')).map(r => M.enrollmentFrom(r, byEnr.get(String(r.id)) ?? [])),
    payments: payments.map(F('payments')).map(M.paymentFrom), reservations: reservations.map(F('reservations')).map(M.reservationFrom),
    expenses: expenses.map(F('expenses')).map(M.expenseFrom), logs: logs.map(F('activity_logs')).map(M.logFrom),
  };
}

// ---------------------------------------------------------------------------------------------
// Saving. The app's business logic (repository.ts) produces a new DB; we send only the difference.
// ---------------------------------------------------------------------------------------------
interface Diff { add: Row[]; change: Row[]; remove: string[]; }
function diff(prev: Row[], next: Row[]): Diff {
  const pm = new Map(prev.map(r => [String(r.id), JSON.stringify(r)]));
  const nm = new Set(next.map(r => String(r.id)));
  const add: Row[] = [], change: Row[] = [];
  for (const r of next) { const old = pm.get(String(r.id)); if (old === undefined) add.push(r); else if (old !== JSON.stringify(r)) change.push(r); }
  return { add, change, remove: [...pm.keys()].filter(id => !nm.has(id)) };
}
const renewalRows = (list: Enrollment[]): Row[] => list.flatMap(e => (e.renewals ?? []).map(r => M.renewalTo(r, e.id)));
const IMMUTABLE = ['id', 'created_by', 'created_at', 'receipt_no', 'student_id', 'enrollment_id', 'collected_by', 'branch_id'];

async function insertRows(table: string, rows: Row[]) {
  if (!rows.length) return;
  const { error } = await sb().from(table).insert(rows);
  if (error) throw new Error(friendly(error));
}
async function updateRows(table: string, rows: Row[], keep: string[] = []) {
  await Promise.all(rows.map(async r => {
    const body = Object.fromEntries(Object.entries(r).filter(([k]) => !IMMUTABLE.includes(k) || keep.includes(k)));
    const { data, error } = await sb().from(table).update(body).eq('id', String(r.id)).select('id');
    if (error) throw new Error(friendly(error));
    if (!data?.length) throw new Error('Not allowed (or the record no longer exists) — ' + table);
  }));
}
async function removeRows(table: string, ids: string[]) {
  if (!ids.length) return;
  const { data, error } = await sb().from(table).delete().in('id', ids).select('id');
  if (error) throw new Error(friendly(error));
  if ((data?.length ?? 0) < ids.length) throw new Error('Only a Manager or Super Admin can delete this.');
}

/** Save the changes between two DB states of one Shakha to Supabase (in dependency order). */
export async function persist(prev: DB, next: DB, b: Branch): Promise<void> {
  const T = (t: string) => toDb(t, b);
  const d = {
    desks: diff(prev.desks.map(M.deskTo).map(T('desks')), next.desks.map(M.deskTo).map(T('desks'))),
    students: diff(prev.students.map(M.studentTo).map(T('students')), next.students.map(M.studentTo).map(T('students'))),
    enrollments: diff(prev.enrollments.map(M.enrollmentTo).map(T('enrollments')), next.enrollments.map(M.enrollmentTo).map(T('enrollments'))),
    renewals: diff(renewalRows(prev.enrollments).map(T('renewals')), renewalRows(next.enrollments).map(T('renewals'))),
    payments: diff(prev.payments.map(M.paymentTo).map(T('payments')), next.payments.map(M.paymentTo).map(T('payments'))),
    reservations: diff(prev.reservations.map(M.reservationTo).map(T('reservations')), next.reservations.map(M.reservationTo).map(T('reservations'))),
    expenses: diff(prev.expenses.map(M.expenseTo).map(T('expenses')), next.expenses.map(M.expenseTo).map(T('expenses'))),
    logs: diff(prev.logs.map(M.logTo).map(T('activity_logs')), next.logs.map(M.logTo).map(T('activity_logs'))),
    staff: diff(prev.staff.map(M.staffTo), next.staff.map(M.staffTo)),
  };
  const settingsChanged = JSON.stringify(M.settingsTo(prev.settings)) !== JSON.stringify(M.settingsTo(next.settings));

  // Staff + settings first (other rows reference them)
  await updateRows('staff_profiles', d.staff.change);
  if (settingsChanged) {
    const { data, error } = await sb().from('settings').update(M.settingsTo(next.settings)).eq('branch_id', b.id).select('branch_id');
    if (error) throw new Error(friendly(error));
    if (!data?.length) throw new Error('Only a Manager or Super Admin can change settings.');
  }
  // Parents before children
  await insertRows('desks', d.desks.add);
  await updateRows('desks', d.desks.change);
  await insertRows('students', d.students.add);
  await updateRows('students', d.students.change);
  await insertRows('enrollments', d.enrollments.add);
  await updateRows('enrollments', d.enrollments.change);
  await insertRows('renewals', d.renewals.add);
  await insertRows('payments', d.payments.add);
  await updateRows('payments', d.payments.change);
  await insertRows('reservations', d.reservations.add);
  await updateRows('reservations', d.reservations.change);
  await insertRows('expenses', d.expenses.add);
  await updateRows('expenses', d.expenses.change);
  // Log entries are append-only (the app only keeps the newest 500 in memory — never delete older ones)
  await insertRows('activity_logs', d.logs.add);
  // Removals last. Only expenses and surplus desks can be removed.
  await removeRows('expenses', d.expenses.remove);
  await removeRows('desks', d.desks.remove);
}

// ---------------------------------------------------------------------------------------------
// Student photos. Files are tiny JPEGs (≤ 25 KB) kept in Storage; the student row stores only the path.
// ---------------------------------------------------------------------------------------------
const rand = (): string => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const NEEDS_SQL = ' (If this keeps happening, run database/photo-upload.sql once in the Supabase SQL Editor.)';

/** Staff: upload a photo picked in the student form; returns the public image URL. */
export async function uploadStaffPhoto(blob: Blob): Promise<string> {
  const path = `staff/${rand()}.jpg`;
  const { error } = await sb().storage.from(M.PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  if (error) throw new Error(friendly(error) + NEEDS_SQL);
  return sb().storage.from(M.PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

export interface PhotoLinkInfo { ok: boolean; reason?: 'invalid' | 'used' | 'expired'; name?: string; secondsLeft?: number; }
/** Staff: make a QR link (valid 30 minutes, one use) for one student. */
export async function createPhotoLink(studentId: string, b: Branch): Promise<{ token: string; secondsLeft: number }> {
  const { data, error } = await sb().rpc('create_photo_link', { p_student_id: pfxOf(b) + studentId });
  if (error) throw new Error(friendly(error) + NEEDS_SQL);
  return { token: String(data), secondsLeft: 30 * 60 };
}
export async function photoLinkInfo(token: string): Promise<PhotoLinkInfo> {
  const { data, error } = await sb().rpc('photo_link_info', { p_token: token });
  if (error) throw new Error(friendly(error));
  const d = data as { ok: boolean; reason?: PhotoLinkInfo['reason']; name?: string; seconds_left?: number };
  return { ok: !!d.ok, reason: d.reason, name: d.name, secondsLeft: d.seconds_left };
}
/** Student's phone: upload the compressed photo and attach it to the student. */
export async function submitPhotoByLink(token: string, blob: Blob): Promise<void> {
  const path = `${token}/${rand()}.jpg`;
  const up = await sb().storage.from(M.PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  if (up.error) throw new Error(/row-level security|not allowed|unauthorized/i.test(up.error.message) ? 'This link has expired or was already used. Ask the library for a new QR code.' : friendly(up.error));
  const { error } = await sb().rpc('submit_student_photo', { p_token: token, p_path: path });
  if (error) throw new Error(friendly(error));
}

// ---- Shareable receipt links (database/receipt-links.sql) ----
const NEEDS_RECEIPT_SQL = ' (Run database/receipt-links.sql once in the Supabase SQL Editor.)';
export async function createReceiptLink(paymentId: string, b: Branch): Promise<string> {
  const { data, error } = await sb().rpc('create_receipt_link', { p_payment_id: pfxOf(b) + paymentId });
  if (error) throw new Error(friendly(error) + NEEDS_RECEIPT_SQL);
  return String(data);
}
// ---- Shareable admission-form links (database/admission-links.sql) ----
const NEEDS_ADMISSION_SQL = ' (Run database/admission-links.sql once in the Supabase SQL Editor.)';
export async function createAdmissionLink(enrollmentId: string, b: Branch): Promise<string> {
  const { data, error } = await sb().rpc('create_admission_link', { p_enrollment_id: pfxOf(b) + enrollmentId });
  if (error) throw new Error(friendly(error) + NEEDS_ADMISSION_SQL);
  return String(data);
}
export async function getAdmissionRaw(token: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await sb().rpc('get_admission', { p_token: token });
  if (error) throw new Error(friendly(error));
  const d = data as Record<string, unknown> | null;
  return d && d.ok ? d : null;
}
export async function getReceiptRaw(token: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await sb().rpc('get_receipt', { p_token: token });
  if (error) throw new Error(friendly(error));
  const d = data as Record<string, unknown> | null;
  return d && d.ok ? d : null;
}

// ---- Shareable ID-card links (database/idcard-links.sql) ----
const NEEDS_IDCARD_SQL = ' (Run database/idcard-links.sql once in the Supabase SQL Editor.)';
export async function createIdCardLink(studentId: string, b: Branch): Promise<string> {
  const { data, error } = await sb().rpc('create_idcard_link', { p_student_id: pfxOf(b) + studentId });
  if (error) throw new Error(friendly(error) + NEEDS_IDCARD_SQL);
  return String(data);
}
export async function getIdCardRaw(token: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await sb().rpc('get_idcard', { p_token: token });
  if (error) throw new Error(friendly(error));
  const d = data as Record<string, unknown> | null;
  return d && d.ok ? d : null;
}
