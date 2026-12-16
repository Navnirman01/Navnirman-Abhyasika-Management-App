import type { DB } from '../../types';
import { CATEGORY_LABEL, fmtDate, SLOT_NAME, enrCategory } from '../../utils/format';
import { activeEnrollmentOf, enrollmentFin, staffName, studentById, studentFin } from '../../services/demo/selectors';
import { CATEGORIES } from '../../utils/desks';
import type { DeskInfo } from '../../services/demo/selectors';

export interface Filters { year: string; month: string; from: string; to: string; student: string; category: string; staff: string; status: string; }
export interface Report { headers: string[]; rows: (string | number)[][]; summary: string; }
export type ReportId = 'student' | 'admission' | 'payment' | 'renewals' | 'pending' | 'monthly' | 'staffAdm' | 'staffPay' | 'occupancy' | 'expenses' | 'pnl';
export const REPORTS: { id: ReportId; label: string; uses: (keyof Filters)[] }[] = [
  { id: 'student', label: 'Student Report', uses: ['student', 'category', 'staff', 'status'] },
  { id: 'admission', label: 'Admission Report', uses: ['year', 'month', 'from', 'to', 'student', 'category', 'staff'] },
  { id: 'payment', label: 'Payment Report', uses: ['year', 'month', 'from', 'to', 'student', 'category', 'staff', 'status'] },
  { id: 'renewals', label: 'Renewals Report', uses: ['year', 'month', 'from', 'to', 'student', 'category', 'staff'] },
  { id: 'pending', label: 'Pending Fees', uses: ['student', 'category', 'status'] },
  { id: 'monthly', label: 'Monthly Collection', uses: ['year', 'category', 'staff'] },
  { id: 'staffAdm', label: 'Staff-wise Admissions', uses: ['year', 'month', 'from', 'to', 'category'] },
  { id: 'staffPay', label: 'Staff-wise Payments', uses: ['year', 'month', 'from', 'to', 'category'] },
  { id: 'occupancy', label: 'Desk Occupancy', uses: ['category'] },
  { id: 'expenses', label: 'Expenses', uses: ['year', 'month', 'from', 'to', 'staff'] },
  { id: 'pnl', label: 'Profit / Loss Overview', uses: ['year'] },
];
const R = (p: number) => Math.round(p) / 100;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const money = (n: number) => '₹' + n.toLocaleString('en-IN');

export function buildReport(id: ReportId, db: DB, f: Filters, deskMap: Map<string, DeskInfo>): Report {
  const inDate = (d: string) => (!f.year || d.startsWith(f.year)) && (!f.month || d.slice(5, 7) === f.month) && (!f.from || d.slice(0, 10) >= f.from) && (!f.to || d.slice(0, 10) <= f.to);
  const catOfEn = (eid: string) => db.enrollments.find(e => e.id === eid)?.category;
  switch (id) {
    case 'student': {
      const rows = db.students.filter(s => !s.deleted && (!f.student || s.id === f.student) && (!f.staff || s.createdBy === f.staff)).map(s => ({ s, e: activeEnrollmentOf(db, s.id), fin: studentFin(db, s.id) }))
        .filter(x => (!f.category || x.e?.category === f.category) && (!f.status || x.fin.status === f.status));
      return { headers: ['Student ID', 'Name', 'Mobile', 'Category', 'Desk', 'Plan', 'Total (₹)', 'Paid (₹)', 'Pending (₹)', 'Payment status', 'Active'],
        rows: rows.map(({ s, e, fin }) => [s.id, s.name, s.mobile, e ? enrCategory(e) : '—', (e ? e.deskId || 'No desk' : '—'), e ? db.settings.plans.find(p => p.id === e.planId)?.name ?? '' : '—', R(fin.total), R(fin.paid), R(fin.pending), fin.status, s.active ? 'Yes' : 'No']),
        summary: `${rows.length} students · pending ${money(R(sum(rows.map(r => r.fin.pending))))}` };
    }
    case 'admission': {
      const rows = db.enrollments.filter(e => !e.deleted && inDate(e.startDate) && (!f.student || e.studentId === f.student) && (!f.category || e.category === f.category) && (!f.staff || e.createdBy === f.staff));
      return { headers: ['Enrollment', 'Student ID', 'Student', 'Desk', 'Category', 'Slot', 'Start date', 'Fees (₹)', 'Admission created by', 'Desk assigned by'],
        rows: rows.map(e => [e.id, e.studentId, studentById(db, e.studentId)?.name ?? '', (e.deskId || 'No desk'), enrCategory(e), SLOT_NAME[e.slot], fmtDate(e.startDate), R(e.totalFees), staffName(db, e.createdBy), staffName(db, e.deskAssignedBy)]),
        summary: `${rows.length} admissions · fees booked ${money(R(sum(rows.map(e => e.totalFees))))}` };
    }
    case 'payment': {
      const rows = db.payments.filter(p => inDate(p.date) && (!f.student || p.studentId === f.student) && (!f.category || catOfEn(p.enrollmentId) === f.category) && (!f.staff || p.collectedBy === f.staff) && (!f.status || enrollmentFin(db, p.enrollmentId).status === f.status));
      return { headers: ['Payment ID', 'Receipt', 'Date', 'Student', 'Type', 'Period', 'Amount (₹)', 'Method', 'Collected by'],
        rows: rows.map(p => [p.id, p.receiptNo, fmtDate(p.date), studentById(db, p.studentId)?.name ?? '', p.kind === 'renewal' ? 'Renewal' : (p.kind ?? (p.notes === 'Initial payment' ? 'admission' : 'instalment')) === 'admission' ? 'Admission' : 'Instalment', p.period ?? p.feeMonth, R(p.amount), p.method, staffName(db, p.collectedBy)]),
        summary: `${rows.length} payments · collected ${money(R(sum(rows.map(p => p.amount))))}` };
    }
    case 'renewals': {
      const rows = db.enrollments.filter(e => !e.deleted).flatMap(e => (e.renewals ?? []).map(r => ({ e, r }))).filter(({ e, r }) => inDate(r.date) && (!f.student || e.studentId === f.student) && (!f.category || e.category === f.category) && (!f.staff || r.by === f.staff));
      return { headers: ['Renewed on', 'Student ID', 'Student', 'Desk', 'Period', 'Fee (₹)', 'Renewed by'],
        rows: rows.map(({ e, r }) => [fmtDate(r.date), e.studentId, studentById(db, e.studentId)?.name ?? '', e.deskId || 'No desk', `${fmtDate(r.from)} – ${fmtDate(r.to)}`, R(r.fees), staffName(db, r.by)]),
        summary: `${rows.length} renewals · fees ${money(R(sum(rows.map(x => x.r.fees))))}` };
    }
    case 'pending': {
      const rows = db.enrollments.filter(e => e.active && (!f.student || e.studentId === f.student) && (!f.category || e.category === f.category)).map(e => ({ e, fin: enrollmentFin(db, e.id) })).filter(x => x.fin.pending > 0 && (!f.status || x.fin.status === f.status));
      return { headers: ['Student ID', 'Student', 'Mobile', 'Desk', 'Total (₹)', 'Paid (₹)', 'Pending (₹)', 'Valid till', 'Status'],
        rows: rows.map(({ e, fin }) => [e.studentId, studentById(db, e.studentId)?.name ?? '', studentById(db, e.studentId)?.mobile ?? '', e.deskId || 'No desk', R(fin.total), R(fin.paid), R(fin.pending), fmtDate(e.validTill), fin.status]),
        summary: `${rows.length} enrollments · pending ${money(R(sum(rows.map(r => r.fin.pending))))}` };
    }
    case 'monthly': {
      const m = new Map<string, { n: number; amt: number; cash: number; online: number }>();
      db.payments.filter(p => (!f.year || p.date.startsWith(f.year)) && (!f.category || catOfEn(p.enrollmentId) === f.category) && (!f.staff || p.collectedBy === f.staff)).forEach(p => {
        const k = p.date.slice(0, 7); const x = m.get(k) ?? { n: 0, amt: 0, cash: 0, online: 0 }; x.n++; x.amt += p.amount; if (p.method === 'Cash') x.cash += p.amount; else x.online += p.amount; m.set(k, x);
      });
      const rows = [...m.entries()].sort();
      return { headers: ['Month', 'Payments', 'Cash (₹)', 'Online / other (₹)', 'Total (₹)'], rows: rows.map(([k, x]) => [k, x.n, R(x.cash), R(x.online), R(x.amt)]), summary: `Total ${money(R(sum(rows.map(r => r[1].amt))))}` };
    }
    case 'staffAdm': {
      const rows = db.staff.map(s => {
        const en = db.enrollments.filter(e => !e.deleted && e.createdBy === s.id && inDate(e.startDate) && (!f.category || e.category === f.category));
        return [s.name, s.role, db.students.filter(x => x.createdBy === s.id && inDate(x.createdAt)).length, en.length, db.enrollments.filter(e => e.deskAssignedBy === s.id && inDate(e.startDate) && (!f.category || e.category === f.category)).length, R(sum(en.map(e => e.totalFees)))];
      });
      return { headers: ['Staff', 'Role', 'Students registered', 'Admissions created', 'Desks assigned', 'Fees booked (₹)'], rows, summary: `${sum(rows.map(r => r[3] as number))} admissions in total (creator only — payment collection is reported separately)` };
    }
    case 'staffPay': {
      const rows = db.staff.map(s => {
        const p = db.payments.filter(x => x.collectedBy === s.id && inDate(x.date) && (!f.category || catOfEn(x.enrollmentId) === f.category));
        return [s.name, s.role, p.length, R(sum(p.filter(x => x.method === 'Cash').map(x => x.amount))), R(sum(p.filter(x => x.method !== 'Cash').map(x => x.amount))), R(sum(p.map(x => x.amount)))];
      });
      return { headers: ['Staff', 'Role', 'Payments collected', 'Cash (₹)', 'Online / other (₹)', 'Total collected (₹)'], rows, summary: `Total ${money(sum(rows.map(r => r[5] as number)))} (collector only — admission creator is reported separately)` };
    }
    case 'occupancy': {
      const rows: (string | number)[][] = [];
      CATEGORIES.filter(c => !f.category || c === f.category).forEach(c => {
        const sections = [...new Set([...deskMap.values()].filter(i => i.desk.category === c).map(i => i.desk.section))].sort();
        sections.forEach(sec => {
          const l = [...deskMap.values()].filter(i => i.desk.category === c && i.desk.section === sec); const n = (s: string) => l.filter(i => i.status === s).length;
          rows.push([CATEGORY_LABEL[c], `Section ${sec}`, l.length, n('occupied'), n('available'), n('reserved'), n('maintenance'), `${Math.round((n('occupied') / l.length) * 100)}%`]);
        });
      });
      return { headers: ['Category', 'Section', 'Total', 'Occupied', 'Available', 'Reserved', 'Maintenance', 'Occupancy'], rows, summary: `${sum(rows.map(r => r[2] as number))} desks in report` };
    }
    case 'expenses': {
      const rows = db.expenses.filter(e => inDate(e.date) && (!f.staff || e.addedBy === f.staff)).sort((a, b) => b.date.localeCompare(a.date));
      return { headers: ['Date', 'Category', 'Description', 'Method', 'Amount (₹)', 'Added by'], rows: rows.map(e => [fmtDate(e.date), e.category, e.description, e.method, R(e.amount), staffName(db, e.addedBy)]), summary: `Total expenses ${money(R(sum(rows.map(e => e.amount))))}` };
    }
    case 'pnl': {
      const keys = new Set<string>(); const inc = new Map<string, number>(); const exp = new Map<string, number>();
      db.payments.filter(p => !f.year || p.date.startsWith(f.year)).forEach(p => { const k = p.date.slice(0, 7); keys.add(k); inc.set(k, (inc.get(k) ?? 0) + p.amount); });
      db.expenses.filter(e => !f.year || e.date.startsWith(f.year)).forEach(e => { const k = e.date.slice(0, 7); keys.add(k); exp.set(k, (exp.get(k) ?? 0) + e.amount); });
      const rows = [...keys].sort().map(k => [k, R(inc.get(k) ?? 0), R(exp.get(k) ?? 0), R((inc.get(k) ?? 0) - (exp.get(k) ?? 0))]);
      const net = sum(rows.map(r => r[3] as number));
      return { headers: ['Month', 'Income (₹)', 'Expenses (₹)', 'Net (₹)'], rows, summary: `Net ${net >= 0 ? 'profit' : 'loss'}: ${money(Math.abs(net))}` };
    }
  }
}
