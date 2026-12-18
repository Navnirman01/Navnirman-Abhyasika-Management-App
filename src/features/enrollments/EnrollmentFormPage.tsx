import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Button, Card, Field, Input, PageHeader, Select, Textarea } from '../../components/ui';
import { StudentFields, emptyStudent } from '../students/StudentFields';
import { usePlan } from './usePlan';
import * as repo from '../../services/demo/repository';
import { CATEGORY_LABEL, inr, SHIFTS, SLOT_NAME, slotsConflict, toPaise } from '../../utils/format';
import { CATEGORIES } from '../../utils/desks';
import type { Category, PayMethod, Slot } from '../../types';
import AdmissionDocsModal from './AdmissionDocsModal';
import { activeEnrollmentOf } from '../../services/demo/selectors';
import { depositFee, regFee, monthlyFee, periodFee, planPrice, slotFee } from '../../utils/fees';

const NONE = '__none';

export default function EnrollmentFormPage() {
  const { db, deskMap, act, staff } = useApp(); const nav = useNavigate(); const [sp] = useSearchParams();
  const preDesk = sp.get('desk') ?? ''; const reservationId = sp.get('reservation') ?? undefined;
  const [existing, setExisting] = useState(sp.get('student') ?? '');
  const [sv, setSv] = useState({ ...emptyStudent(), name: sp.get('name') ?? '', mobile: sp.get('mobile') ?? '' });
  const [category, setCategory] = useState<Category>((preDesk && deskMap.get(preDesk)?.desk.category) || 'general');
  const [deskId, setDeskId] = useState(preDesk); const [slot, setSlot] = useState<Slot>('morning');
  const noDesk = deskId === NONE;
  const monthly = deskId && !noDesk ? monthlyFee(deskId) : monthlyFee('');
  const plan = usePlan(db.settings.plans, slot, undefined, undefined, monthly);
  const [reg, setReg] = useState(String(regFee() / 100)); const [dep, setDep] = useState(String(depositFee() / 100));
  const [initial, setInitial] = useState(''); const [method, setMethod] = useState<PayMethod>('Cash'); const [ref, setRef] = useState(''); const [notes, setNotes] = useState('');
  const [target, setTarget] = useState('');
  const [docs, setDocs] = useState<{ enr: string; pay?: string; student: string } | null>(null); const done = docs?.student ?? null;
  const ex = db.students.find(s => s.id === existing);
  const girlsOnly = !noDesk && category === 'girls' && (ex ? ex.gender !== 'F' : sv.gender !== 'F');
  const deskOptions = useMemo(() => [...deskMap.values()].filter(i => i.desk.category === category && i.status !== 'maintenance' && (i.status !== 'reserved' || i.reservation?.id === reservationId) && !i.enrollments.some(e => slotsConflict(e.slot, slot))).sort((a, b) => a.desk.number - b.desk.number), [deskMap, category, slot, reservationId]);
  const [find, setFind] = useState('');
  const eligible = useMemo(() => { const q = find.trim().toLowerCase(); return db.students.filter(s => s.active && !activeEnrollmentOf(db, s.id) && (!q || s.id === existing || (s.name + ' ' + s.mobile + ' ' + s.id).toLowerCase().includes(q))); }, [db, find, existing]);
  const regP = toPaise(reg); const depP = toPaise(dep);
  const feeP = toPaise(plan.total); const total = feeP + regP + depP; const init = toPaise(initial);
  const tariff = monthly > 0;
  const first = tariff ? periodFee(slotFee(monthly, slot), plan.plans.find(p => p.id === plan.planId)?.months ?? 1, plan.start) : null;
  const submit = () => {
    if (!deskId) return;
    const r = act((d, by) => repo.enrollStudent(d, by, { student: sv, existingStudentId: existing || undefined, deskId: noDesk ? '' : deskId, regFee: regP, deposit: depP, slot, planId: plan.planId, totalFees: total, startDate: plan.start, validTill: plan.validTill, initialPayment: init, method, ref, notes, reservationId, target }), 'Enrollment completed.');
    if (r) setDocs({ enr: r.enrollment.id, pay: r.payment?.id, student: r.student.id });
  };
  return (
    <div>
      <Link to="/admin/enrollments" className="inline-flex items-center gap-1 text-sm text-brand mb-3"><ArrowLeft size={14} />All enrollments</Link>
      <PageHeader title="New Enrollment" subtitle="Creates the student, assigns the desk and records the first payment in one step" />
      <div className="grid xl:grid-cols-2 gap-4">
        <Card className="p-5 space-y-4 self-start">
          <h2 className="font-semibold">1. Student details</h2>
          <div className="rounded-xl bg-tint px-3 py-2 text-sm">Enrolling as <b>{staff?.name}</b> <span className="text-mute">· this enrollment and its payment will be recorded under your name</span></div>
          <Field label="Existing / imported student (optional)" hint={`${eligible.length} student(s) without a desk${find ? ' match your search' : ''}`}><Input placeholder="Search name, mobile or ID" value={find} onChange={e => setFind(e.target.value)} className="mb-2" /><Select value={existing} onChange={e => setExisting(e.target.value)}><option value="">＋ Create a new student</option>{eligible.slice(0, 200).map(s => <option key={s.id} value={s.id}>{s.name} · {s.mobile} · {s.id}{s.imported ? ' · imported' : ''}</option>)}</Select></Field>
          {!existing && <StudentFields v={sv} set={setSv} />}
        </Card>
        <Card className="p-5 space-y-4 self-start">
          <h2 className="font-semibold">2. Desk, plan & payment</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Desk category"><Select value={category} onChange={e => { setCategory(e.target.value as Category); setDeskId(''); }}>{CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select></Field>
            <Field label="Time slot"><Select value={slot} onChange={e => { setSlot(e.target.value as Slot); setDeskId(''); }}>{SHIFTS.map(s => <option key={s} value={s}>{SLOT_NAME[s]}</option>)}</Select></Field>
            <Field label={`Desk number (${deskOptions.length} available)`} hint="No desk free? Pick 'No desk yet' — the student joins the Without-desk list at ₹500 / month and gets a desk later." className="sm:col-span-2" error={girlsOnly ? 'Girls desks are for female students — change gender or category.' : undefined}>
              <Select value={deskId} onChange={e => setDeskId(e.target.value)}><option value="">— Select desk —</option><option value={NONE}>No desk yet (waiting list) · {inr(monthlyFee(''))} / month</option>{deskOptions.map(i => <option key={i.desk.id} value={i.desk.id}>{i.desk.id} · {inr(monthlyFee(i.desk.id))} / month{i.status === 'reserved' ? ' (reserved for this enrollment)' : i.enrollments.length ? ' (other slot free)' : ''}</option>)}</Select>
            </Field>
            <Field label="Enrollment date"><Input type="date" value={plan.start} onChange={e => plan.setStart(e.target.value)} /></Field>
            <Field label="Fee plan"><Select value={plan.planId} onChange={e => plan.setPlanId(e.target.value)}>{plan.plans.map(p => <option key={p.id} value={p.id}>{p.name} — {inr(tariff ? planPrice(slotFee(monthly, slot), p.months) : p.price)}</option>)}</Select></Field>
            <Field label="Valid till"><Input type="date" value={plan.validTill} onChange={e => plan.setValidTill(e.target.value)} /></Field>
            <Field label="Registration fee (₹)"><Input type="number" min={0} value={reg} onChange={e => setReg(e.target.value)} /></Field>
            <Field label="Deposit (₹)" hint="Refundable"><Input type="number" min={0} value={dep} onChange={e => setDep(e.target.value)} /></Field>
            <Field label="Fee for the period (₹)" hint={first ? (first.firstDays < 28 || plan.start.slice(8) !== '01' ? `Joining month: ${first.firstDays} day(s) × ${inr(slotFee(monthly, slot))} ÷ 30. Renews on the 1st.` : 'Full month. Renews on the 1st.') : undefined}><Input type="number" min={0} value={plan.total} onChange={e => plan.setTotal(e.target.value)} /></Field>
            <Field label="Total to pay now (₹)"><div className="h-10 flex items-center px-3 rounded-lg bg-tint font-bold">{inr(total)}</div></Field>
            <Field label="Initial payment (₹)" hint={init > 0 ? `Balance: ${inr(Math.max(0, total - init))}` : `Full amount ${inr(total)} — leave empty for no payment`} error={init > total ? 'Cannot exceed total fees' : undefined}><Input type="number" min={0} value={initial} onChange={e => setInitial(e.target.value)} /></Field>
            <Field label="Payment method"><Select value={method} onChange={e => setMethod(e.target.value as PayMethod)}>{(['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other'] as PayMethod[]).map(m => <option key={m}>{m}</option>)}</Select></Field>
            {init > 0 && method !== 'Cash' && <Field label="Transaction reference *" className="sm:col-span-2"><Input value={ref} onChange={e => setRef(e.target.value)} /></Field>}
            <Field label="Target / उद्दिष्ट" hint="Exam or goal the student is preparing for (e.g. Police Bharti, MPSC, NEET). Printed on the admission form." className="sm:col-span-2"><Input value={target} maxLength={120} onChange={e => setTarget(e.target.value)} placeholder="e.g. MPSC / पोलीस भरती" /></Field>
            <Field label="Notes" className="sm:col-span-2"><Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
          </div>
          <Button className="w-full" icon={<Check size={16} />} disabled={!deskId || girlsOnly || init > total || !!done} onClick={submit}>Complete enrollment</Button>
        </Card>
      </div>
      {docs && <AdmissionDocsModal enrollmentId={docs.enr} paymentId={docs.pay} onClose={() => nav(`/admin/students/${docs.student}`)} />}
    </div>
  );
}
