import type { DB } from '../types';
import { enrollmentFin, staffName } from '../services/demo/selectors';
import { CATEGORY_LABEL, SLOT_NAME } from './format';
import { downloadCSV } from './csv';

/** Full-data export for the Super Admin: everything the app stores, as one Excel workbook (one sheet per kind) or one CSV per kind. */
export interface Dataset { id: string; label: string; headers: string[]; rows: (string | number)[][] }

const rs = (paise?: number): number => Math.round((paise ?? 0)) / 100;
const yn = (b?: boolean): string => (b ? 'Yes' : 'No');

export function buildDatasets(db: DB): Dataset[] {
  const stu = new Map(db.students.map(s => [s.id, s]));
  const enr = new Map(db.enrollments.map(e => [e.id, e]));
  const sName = (id: string) => stu.get(id)?.name ?? id;

  const students: Dataset = {
    id: 'students', label: 'Students',
    headers: ['Student ID', 'Name', 'Mobile', 'Alternate mobile', 'Email', 'Gender', 'Date of birth', 'Father', 'Mother', 'Address', 'Education', 'Aadhaar', 'Has photo', 'Active', 'Deleted', 'Imported', 'Cancelled on', 'Refund note', 'Remark', 'Added by', 'Added on'],
    rows: db.students.map(s => [s.id, s.name, s.mobile, s.altMobile, s.email, s.gender === 'F' ? 'Female' : 'Male', s.dob, s.father, s.mother, s.address, s.education, s.aadhaar, yn(!!s.photo), yn(s.active), yn(s.deleted), yn(s.imported), s.cancelledOn ?? '', s.refund ?? '', s.remark ?? '', s.imported ? 'Imported' : staffName(db, s.createdBy), s.createdAt.slice(0, 10)]),
  };

  const enrollments: Dataset = {
    id: 'enrollments', label: 'Enrollments',
    headers: ['Enrollment ID', 'Student ID', 'Student name', 'Mobile', 'Desk', 'Category', 'Shift', 'Target', 'Start date', 'Valid till', 'Active', 'Deleted', 'Registration fee (₹)', 'Deposit (₹)', 'Total fees (₹)', 'Paid (₹)', 'Pending (₹)', 'Released on', 'Release reason', 'Notes', 'Created by', 'Created on'],
    rows: db.enrollments.map(e => { const f = enrollmentFin(db, e.id); return [e.id, e.studentId, sName(e.studentId), stu.get(e.studentId)?.mobile ?? '', e.deskId || 'No desk', e.deskId ? CATEGORY_LABEL[e.category] : 'Without desk', SLOT_NAME[e.slot], e.target ?? '', e.startDate, e.validTill, yn(e.active), yn(e.deleted), rs(e.regFee), rs(e.deposit), rs(e.totalFees), rs(f.paid), rs(f.pending), e.endedAt ?? '', e.releaseReason ?? '', e.notes, e.imported ? 'Imported' : staffName(db, e.createdBy), e.createdAt.slice(0, 10)]; }),
  };

  const payments: Dataset = {
    id: 'payments', label: 'Payments',
    headers: ['Receipt no.', 'Date', 'Student ID', 'Student name', 'Enrollment', 'Desk', 'Amount (₹)', 'Method', 'Reference', 'Fee month', 'Period', 'Kind', 'Notes', 'Collected by', 'Recorded at'],
    rows: [...db.payments].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)).map(p => [p.receiptNo, p.date, p.studentId, sName(p.studentId), p.enrollmentId, enr.get(p.enrollmentId)?.deskId || 'No desk', rs(p.amount), p.method, p.ref, p.feeMonth, p.period ?? '', p.kind ?? '', p.notes, staffName(db, p.collectedBy), p.createdAt.slice(0, 16).replace('T', ' ')]),
  };

  const byMonth = new Map<string, { n: number; sum: number }>();
  for (const p of db.payments) { const m = p.date.slice(0, 7); const c = byMonth.get(m) ?? { n: 0, sum: 0 }; c.n += 1; c.sum += p.amount; byMonth.set(m, c); }
  const monthly: Dataset = {
    id: 'monthly', label: 'Monthly fees',
    headers: ['Month', 'Receipts', 'Collected (₹)'],
    rows: [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([m, c]) => [m, c.n, rs(c.sum)]),
  };

  const renewals: Dataset = {
    id: 'renewals', label: 'Renewals',
    headers: ['Renewal ID', 'Enrollment', 'Student ID', 'Student name', 'Renewed on', 'From', 'To', 'Fees (₹)', 'By'],
    rows: db.enrollments.flatMap(e => (e.renewals ?? []).map(r => [r.id, e.id, e.studentId, sName(e.studentId), r.date, r.from, r.to, rs(r.fees), staffName(db, r.by)])),
  };

  const enquiries: Dataset = {
    id: 'enquiries', label: 'Enquiries',
    headers: ['ID', 'Name', 'Mobile', 'Desk', 'Until', 'Status', 'Note', 'Created by', 'Created on'],
    rows: db.reservations.map(r => [r.id, r.name, r.mobile, r.deskId || 'No desk', r.until, r.status, r.note, staffName(db, r.createdBy), r.createdAt.slice(0, 10)]),
  };

  const expenses: Dataset = {
    id: 'expenses', label: 'Expenses',
    headers: ['ID', 'Date', 'Category', 'Amount (₹)', 'Method', 'Description', 'Added by'],
    rows: db.expenses.map(x => [x.id, x.date, x.category, rs(x.amount), x.method, x.description, staffName(db, x.addedBy)]),
  };

  const staff: Dataset = {
    id: 'staff', label: 'Staff',
    headers: ['ID', 'Name', 'Role', 'Phone', 'Active'],
    rows: db.staff.map(s => [s.id, s.name, s.role, s.phone, yn(s.active !== false)]),
  };

  const logs: Dataset = {
    id: 'logs', label: 'Activity log',
    headers: ['When', 'Staff', 'Action', 'Student ID', 'Details'],
    rows: db.logs.map(l => [l.at.slice(0, 19).replace('T', ' '), staffName(db, l.staffId), l.action, l.studentId ?? '', l.desc]),
  };

  return [students, enrollments, payments, monthly, renewals, enquiries, expenses, staff, logs];
}

const stamp = (): string => new Date().toISOString().slice(0, 10);
const safe = (s: string): string => s.replace(/[^\w-]+/g, '_');

/** One CSV file for one kind of data. */
export function exportCsv(ds: Dataset): void { downloadCSV(`Navnirman_${safe(ds.label)}_${stamp()}`, ds.headers, ds.rows); }

/** One Excel workbook with the chosen kinds of data, one sheet each. */
export async function exportWorkbook(sets: Dataset[], fileName = `Navnirman_All_Data_${stamp()}`): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook(); wb.creator = 'Navnirman Abhyasika'; wb.created = new Date();
  for (const ds of sets) {
    const ws = wb.addWorksheet(ds.label.slice(0, 31));
    ws.addRow(ds.headers);
    for (const r of ds.rows) ws.addRow(r);
    const head = ws.getRow(1); head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14284B' } }; });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.columns.forEach((col, i) => { const w = Math.max(ds.headers[i]?.length ?? 8, ...ds.rows.slice(0, 200).map(r => String(r[i] ?? '').length)); col.width = Math.min(Math.max(w + 2, 10), 45); });
    // keep phone numbers / IDs as text so Excel does not turn them into numbers
    ds.headers.forEach((h, i) => { if (/mobile|phone|aadhaar|Student ID/i.test(h)) ws.getColumn(i + 1).numFmt = '@'; });
  }
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = fileName + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
