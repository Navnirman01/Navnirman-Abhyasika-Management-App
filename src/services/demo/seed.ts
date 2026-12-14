import type { DB, Desk, Enrollment, Expense, ExpenseCategory, LogEntry, Payment, PayMethod, Reservation, Settings, Slot, Staff, Student, Category } from '../../types';
import { addDays, addMonths, dstr, daysBetween, SLOT_NAME } from '../../utils/format';
import { buildDesks, CATEGORIES } from '../../utils/desks';
import { AREAS, FEMALE, MALE, SURNAME } from '../../data/names';

export const DB_VERSION = 2; // v2: desk layout 50 / 34 / 23 (seats 1–107)
const EDU = ['B.A.', 'B.Com', 'B.Sc', 'B.E. / B.Tech', '12th (HSC)', 'M.A.', 'M.Com', 'B.Ed', 'Graduate – Final Year'];

export const defaultSettings = (): Settings => ({
  institution: {
    name: 'Navnirman Abhyasika', nameMr: 'नवनिर्माण अभ्यासिका', tagline: 'Study • Learn • Grow',
    address: '2nd Floor, Shivaji Chowk, Karve Road, Pune – 411004, Maharashtra',
    phone: '+91 98765 43210', email: 'info@navnirman-abhyasika.demo',
  },
  desks: { general: 50, mpsc: 34, girls: 23, sections: 1 },
  plans: [
    { id: 'p1', name: '1 Month', months: 1, price: 80000 },
    { id: 'p3', name: '3 Months', months: 3, price: 220000 },
    { id: 'p6', name: '6 Months', months: 6, price: 420000 },
    { id: 'p12', name: '12 Months', months: 12, price: 800000 },
  ],
  receiptPrefix: 'RCP',
  dark: false,
});

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSeed(): DB {
  const r = rng(2026);
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const today = dstr(new Date());
  const year = today.slice(0, 4);
  const settings = defaultSettings();
  const staff: Staff[] = [
    { id: 'st1', name: 'Rahul Pawar', role: 'Super Admin', phone: '9800000001' },
    { id: 'st2', name: 'Nayan Pardeshi', role: 'Manager', phone: '9800000002' },
    { id: 'st3', name: 'Lucky Pardeshi', role: 'Staff', phone: '9800000003' },
  ];
  const staffId = () => pick(staff).id;
  const desks: Desk[] = buildDesks(settings.desks);
  const usedNames = new Set<string>();
  const newName = (g: 'M' | 'F') => {
    for (;;) {
      const n = `${pick(g === 'M' ? MALE : FEMALE)} ${pick(SURNAME)}`;
      if (!usedNames.has(n)) { usedNames.add(n); return n; }
    }
  };
  const mobile = () => String(pick([7, 8, 9])) + String(int(100000000, 999999999));

  // ---- Decide desk states
  const targets: Record<Category, { occ: number; res: number; mnt: number }> = {
    general: { occ: 36, res: 3, mnt: 2 }, mpsc: { occ: 24, res: 2, mnt: 2 }, girls: { occ: 16, res: 2, mnt: 1 },
  };
  interface Spec { gender: 'M' | 'F'; category: Category; deskId: string; slot: Slot; offset: number; active: boolean; }
  const specs: Spec[] = [];
  const reservations: Reservation[] = [];
  const priceFor = (months: number) => settings.plans.find(p => p.months === months)!;

  for (const c of CATEGORIES) {
    const list = desks.filter(d => d.category === c).map(d => d.id).sort(() => r() - 0.5);
    const t = targets[c];
    list.slice(0, t.occ).forEach(id => {
      const roll = r();
      const slot: Slot = roll < 0.6 ? 'full' : roll < 0.8 ? 'morning' : 'evening';
      const g = c === 'girls' ? 'F' : r() < 0.25 ? 'F' : 'M';
      specs.push({ gender: g, category: c, deskId: id, slot, offset: 0, active: true });
      if (slot !== 'full' && r() < 0.45)
        specs.push({ gender: c === 'girls' ? 'F' : r() < 0.25 ? 'F' : 'M', category: c, deskId: id, slot: slot === 'morning' ? 'evening' : 'morning', offset: 0, active: true });
    });
    list.slice(t.occ, t.occ + t.res).forEach((id, i) => {
      reservations.push({
        id: `RSV${year}${String(reservations.length + 1).padStart(3, '0')}`, deskId: id, name: newName(c === 'girls' ? 'F' : 'M'),
        mobile: mobile(), until: addDays(today, int(2, 12)), note: i % 2 ? 'Will pay on joining' : 'Called for admission',
        status: 'active', createdBy: staffId(), createdAt: addDays(today, -int(0, 4)) + 'T11:00:00',
      });
    });
    list.slice(t.occ + t.res, t.occ + t.res + t.mnt).forEach(id => { desks.find(d => d.id === id)!.maintenance = true; });
  }
  // historical (ended) enrolments
  for (let i = 0; i < 8; i++) {
    const c = CATEGORIES[i % 3];
    specs.push({ gender: c === 'girls' ? 'F' : 'M', category: c, deskId: pick(desks.filter(d => d.category === c)).id, slot: 'full', offset: 0, active: false });
  }
  // offsets
  specs.forEach(s => {
    if (!s.active) { s.offset = int(200, 330); return; }
    const x = r();
    s.offset = x < 0.25 ? int(0, 12) : x < 0.55 ? int(13, 60) : x < 0.8 ? int(61, 150) : int(151, 330);
  });
  specs.sort((a, b) => b.offset - a.offset);

  // ---- build students/enrollments
  const students: Student[] = [];
  const enrollments: Enrollment[] = [];
  const seqY: Record<string, number> = {};
  specs.forEach((s, i) => {
    const start = addDays(today, -s.offset);
    const y = start.slice(0, 4);
    seqY[y] = (seqY[y] || 0) + 1;
    const name = newName(s.gender);
    const surname = name.split(' ')[1];
    const by = staffId();
    const sid = `STU${y}${String(seqY[y]).padStart(3, '0')}`;
    students.push({
      id: sid, name, father: `${pick(MALE)} ${surname}`, mother: `${pick(FEMALE)} ${surname}`, mobile: mobile(),
      altMobile: r() < 0.4 ? mobile() : '', email: `${name.split(' ')[0].toLowerCase()}.${surname.toLowerCase()}${int(1, 99)}@example.com`,
      address: `Flat ${int(1, 40)}, ${pick(AREAS)}`, dob: `${int(1996, 2007)}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`,
      photo: '', gender: s.gender, education: pick(EDU), aadhaar: String(int(2000, 9999)) + String(int(10000000, 99999999)), active: true, createdBy: by, createdAt: start + `T${String(int(9, 18)).padStart(2, '0')}:${String(int(0, 5) * 10).padStart(2, '0')}:00`,
    });
    const options = [1, 3, 6, 12].filter(m => (s.active ? m * 30 > s.offset + 4 : m <= 3));
    const months = pick(options);
    const plan = priceFor(months);
    const half = s.slot !== 'full';
    const total = half ? Math.round((plan.price * 0.7) / 100) * 100 : plan.price;
    enrollments.push({
      id: `ENR${y}${String(seqY[y]).padStart(4, '0')}`, studentId: sid, deskId: s.deskId, category: s.category, slot: s.slot,
      planId: plan.id, totalFees: total, startDate: start, validTill: addMonths(start, months), active: s.active,
      endedAt: s.active ? undefined : addMonths(start, months), notes: '', createdBy: by,
      createdAt: start + 'T10:00:00', deskAssignedBy: by,
    });
    if (!s.active && i % 4 === 0) students[students.length - 1].active = false;
  });
  // walk-in students without enrolment
  for (let i = 0; i < 3; i++) {
    const g: 'M' | 'F' = i === 1 ? 'F' : 'M';
    const name = newName(g); const surname = name.split(' ')[1];
    const y = year; seqY[y] = (seqY[y] || 0) + 1;
    students.push({
      id: `STU${y}${String(seqY[y]).padStart(3, '0')}`, name, father: `${pick(MALE)} ${surname}`, mother: `${pick(FEMALE)} ${surname}`,
      mobile: mobile(), altMobile: '', email: '', address: pick(AREAS), dob: `${int(1998, 2006)}-0${int(1, 9)}-1${int(0, 9)}`,
      photo: '', gender: g, education: pick(EDU), aadhaar: '', active: true, createdBy: staffId(), createdAt: addDays(today, -int(0, 3)) + 'T12:00:00',
    });
  }

  // ---- payments
  const payments: Payment[] = [];
  const methods: PayMethod[] = ['Cash', 'UPI', 'UPI', 'Cash', 'Bank Transfer', 'Card'];
  enrollments.forEach(e => {
    const x = r();
    const ratio = !e.active || x < 0.55 ? 1 : x < 0.85 ? pick([0.5, 0.6, 0.75, 0.9]) : 0.3;
    const paid = Math.round((e.totalFees * ratio) / 100) * 100;
    const months = Math.max(1, Math.round(daysBetween(e.startDate, e.validTill) / 30));
    const k = ratio === 1 ? Math.min(months, int(1, 3)) : 1 + (months > 1 && r() < 0.4 ? 1 : 0);
    const end = e.validTill < today ? e.validTill : today;
    const span = daysBetween(e.startDate, end);
    let left = paid;
    for (let j = 0; j < k; j++) {
      const amt = j === k - 1 ? left : Math.round(paid / k / 100) * 100;
      left -= amt;
      const date = addDays(e.startDate, Math.floor((span * j) / k));
      payments.push({
        id: '', receiptNo: '', studentId: e.studentId, enrollmentId: e.id, amount: amt, date, method: pick(methods), ref: '',
        feeMonth: date.slice(0, 7), notes: j === 0 ? 'Initial payment' : 'Instalment', collectedBy: j === 0 && r() < 0.7 ? e.createdBy : staffId(),
        createdAt: date + `T${String(int(9, 19)).padStart(2, '0')}:${String(int(0, 5) * 10).padStart(2, '0')}:00`,
      });
    }
  });
  payments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const pseq: Record<string, number> = {};
  payments.forEach(p => {
    const y = p.date.slice(0, 4); pseq[y] = (pseq[y] || 0) + 1;
    p.id = `PAY${y}${String(pseq[y]).padStart(4, '0')}`;
    p.receiptNo = `${settings.receiptPrefix}${y}${String(pseq[y]).padStart(4, '0')}`;
    if (p.method !== 'Cash') p.ref = (p.method === 'UPI' ? 'UPI' : 'TXN') + int(100000000, 999999999);
  });

  // ---- expenses (6 months)
  const expenses: Expense[] = [];
  const addExp = (category: ExpenseCategory, amount: number, date: string, description: string) =>
    expenses.push({ id: `EXP${String(expenses.length + 1).padStart(4, '0')}`, category, amount: amount * 100, date, description, method: pick(['Cash', 'UPI', 'Bank Transfer'] as PayMethod[]), addedBy: staffId() });
  for (let m = 6; m >= 0; m--) {
    const base = addMonths(today.slice(0, 8) + '01', -m);
    const ym = addDays(base, 0).slice(0, 8);
    const mk = (d: number) => { const date = ym.slice(0, 7) + '-' + String(d).padStart(2, '0'); return date > today ? today : date; };
    addExp('Rent', 28000, mk(1), 'Monthly premises rent');
    addExp('Electricity', int(7500, 11500), mk(8), 'MSEB electricity bill');
    addExp('Internet', 1499, mk(5), 'Fibre broadband');
    addExp('Cleaning', 3000, mk(10), 'Housekeeping staff');
    if (r() < 0.7) addExp('Maintenance', int(800, 4500), mk(int(12, 25)), 'AC / lights repair');
    if (m === 3 || m === 1) addExp('Furniture', int(6000, 14000), mk(15), 'New study desks & chairs');
    if (r() < 0.4) addExp('Other', int(300, 1500), mk(int(3, 27)), 'Stationery & printing');
  }
  expenses.sort((a, b) => a.date.localeCompare(b.date));

  // ---- logs
  const logs: LogEntry[] = [];
  const nm = (id: string) => students.find(s => s.id === id)?.name ?? '';
  students.forEach(s => {
    const e = enrollments.find(x => x.studentId === s.id);
    logs.push({ id: '', staffId: s.createdBy, action: 'Admission Created', studentId: s.id, desc: `${s.name} admitted${e ? ` to desk ${e.deskId} (${SLOT_NAME[e.slot]})` : ''}`, at: s.createdAt });
  });
  payments.forEach(p => logs.push({ id: '', staffId: p.collectedBy, action: 'Payment Collected', studentId: p.studentId, desc: `Collected ₹${p.amount / 100} from ${nm(p.studentId)} (${p.receiptNo})`, at: p.createdAt }));
  reservations.forEach(v => logs.push({ id: '', staffId: v.createdBy, action: 'Desk Reserved', desc: `${v.deskId} reserved for ${v.name}`, at: v.createdAt }));
  logs.sort((a, b) => b.at.localeCompare(a.at));
  const finalLogs = logs.slice(0, 120).map((l, i) => ({ ...l, id: `LOG${String(i + 1).padStart(5, '0')}` }));

  return { version: DB_VERSION, settings, staff, desks, students, enrollments, payments, reservations, expenses, logs: finalLogs };
}
