import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Gavel, Pencil, Phone, Trash2, UserCheck, UserX, Wallet } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, StatCard, Tabs, TableCard } from '../../components/ui';
import { depositPolicy } from '../../utils/fees';
import { activeEnrollmentOf, admissionDate, creditName, enrollmentFin, staffName, studentFin } from '../../services/demo/selectors';
import { CATEGORY_LABEL, fmtDate, inr, SLOT_NAME, todayStr, monthKey, monthLabel, enrCategory } from '../../utils/format';
import * as repo from '../../services/demo/repository';
import StudentFormModal from './StudentFormModal';
import IdCardView from '../id-cards/IdCardView';
import { ReceiptModal } from '../receipts/ReceiptsPage';
import { ReleaseModal } from '../desk-management/DeskModal';
import { DeactivateModal, PenaltyModal } from './StudentActions';
import AdmissionDocsModal from '../enrollments/AdmissionDocsModal';

type Tab = 'personal' | 'enrollments' | 'payments' | 'receipts' | 'idcard';
const TABS: { id: Tab; label: string }[] = [
  { id: 'personal', label: 'Personal Details' }, { id: 'enrollments', label: 'Enrollment History' }, { id: 'payments', label: 'Payment History' },
  { id: 'receipts', label: 'Receipts' }, { id: 'idcard', label: 'ID Card' },
];
const D = ({ k, v }: { k: string; v?: string }) => <div><div className="text-xs text-mute">{k}</div><div className="text-sm font-medium break-words">{v || '—'}</div></div>;

export default function StudentProfilePage() {
  const { id } = useParams(); const { db, act, staff } = useApp(); const nav = useNavigate(); const [delAsk, setDelAsk] = useState(false);
  const [sp, setSp] = useSearchParams(); const tab = (sp.get('tab') as Tab) || 'personal';
  const [edit, setEdit] = useState(false); const [confirm, setConfirm] = useState(false); const [rcpt, setRcpt] = useState<string | null>(null); const [form, setForm] = useState<string | null>(null); const [release, setRelease] = useState(false); const [penalty, setPenalty] = useState(false);
  const s = db.students.find(x => x.id === id);
  if (!s) return <Card><EmptyState title="Student not found" action={<Link to="/admin/students"><Button>Back to students</Button></Link>} /></Card>;
  const en = activeEnrollmentOf(db, s.id); const fin = studentFin(db, s.id);
  const enrs = db.enrollments.filter(e => e.studentId === s.id && !e.deleted);
  /** Admission date (DOA) = start of the current admission; the deposit refund rule counts 3 months from it. */
  const doa = admissionDate(db, s.id); const dep = enrs.length ? ([...enrs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0].deposit ?? 0) : 0;
  const pol = doa ? depositPolicy(doa, todayStr()) : null;
  const pays = db.payments.filter(p => p.studentId === s.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div>
      <Link to="/admin/students" className="inline-flex items-center gap-1 text-sm text-brand mb-3"><ArrowLeft size={14} />All students</Link>
      <Card className="p-5 mb-4">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={s.name} photo={s.photo} size={80} />
          <div className="flex-1 min-w-52">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-bold">{s.name}</h1><Badge tone={s.active ? (en?.deskId ? 'green' : 'orange') : 'red'}>{s.active ? (en?.deskId ? 'Active' : 'Waiting for desk') : 'Cancelled'}</Badge></div>
            <div className="text-sm text-mute mt-0.5">{s.id} · {en?.deskId ? `Desk ${en.deskId} (${enrCategory(en)})` : en ? 'No desk yet · admitted on the Without-desk list' : 'No desk assigned'}{en && (en.regFee || en.deposit) ? ` · Registration ${inr(en.regFee ?? 0)} · Deposit ${inr(en.deposit ?? 0)}` : ''}</div>
            <a href={`tel:${s.mobile}`} className="text-sm text-brand inline-flex items-center gap-1 mt-1"><Phone size={13} />{s.mobile}</a>
            <div className="text-xs text-mute mt-1">{s.imported ? <>Admission date <b>{fmtDate(doa || s.createdAt)}</b> · from existing records</> : <>Admission created by <b>{staffName(db, s.createdBy)}</b> on {fmtDate(s.createdAt)}</>}</div>
            {!s.active && <div className="text-xs mt-1 text-bad font-medium">Admission cancelled{s.cancelledOn ? <> on {fmtDate(s.cancelledOn)}</> : <> (date not recorded)</>}{s.refund ? <> · Refund: {/^\d+$/.test(s.refund) ? `₹${s.refund}` : s.refund}</> : null}</div>}
            {s.remark && <div className="text-xs mt-1 text-mute">{s.remark}</div>}
          </div>
          {s.deleted ? <div className="rounded-xl bg-bad/10 border border-bad/30 text-sm text-bad font-medium px-3 py-2">Deleted student — only the fee records are kept.</div> : <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Pencil size={15} />} onClick={() => setEdit(true)}>Edit</Button>
            <Button variant="secondary" icon={<Wallet size={15} />} onClick={() => nav(`/admin/payments?student=${s.id}`)}>Collect / Renew</Button>
            {en && <Button variant="secondary" icon={<Gavel size={15} />} onClick={() => setPenalty(true)}>Add penalty</Button>}
            {en?.deskId && <Button variant="secondary" icon={<UserX size={15} />} onClick={() => setRelease(true)}>Release desk</Button>}
            {!en && s.active && <Button icon={<UserCheck size={15} />} onClick={() => nav(`/admin/enrollments/new?student=${s.id}`)}>Enroll</Button>}
            <Button variant={s.active ? 'danger' : 'success'} icon={s.active ? <UserX size={15} /> : <UserCheck size={15} />} onClick={() => (s.active ? setConfirm(true) : act((d, by) => repo.setStudentActive(d, by, s.id, true), 'Student activated.'))}>{s.active ? 'Deactivate' : 'Activate'}</Button>
            {staff?.role === 'Super Admin' && <Button variant="danger" icon={<Trash2 size={15} />} onClick={() => setDelAsk(true)}>Delete</Button>}
          </div>}
        </div>
        {dep > 0 && doa && pol && (
          <div className={`mt-4 rounded-xl border p-3 text-sm flex flex-wrap items-center gap-x-4 gap-y-1 ${!s.active ? 'border-line bg-bg' : pol.eligible ? 'border-ok/30 bg-ok/5' : 'border-warn/30 bg-warn/5'}`}>
            <span className="font-semibold">Deposit {inr(dep)}</span>
            <span className="text-mute">Admission (DOA) <b className="text-ink">{fmtDate(doa)}</b></span>
            <span className="text-mute"><b className="text-ink">{pol.months}</b> month{pol.months === 1 ? '' : 's'} completed</span>
            {s.active
              ? <span className={pol.eligible ? 'text-ok font-medium' : 'text-warn font-medium'}>{pol.eligible ? `Refundable now (3 months completed on ${fmtDate(pol.eligibleFrom)})` : `Not refundable before ${fmtDate(pol.eligibleFrom)}`}</span>
              : <span className="text-mute">{s.refund ? (/^\d+$/.test(s.refund) ? `Returned ₹${s.refund}` : s.refund) : 'Cancelled'}</span>}
          </div>)}
        <div className="grid grid-cols-3 gap-3 mt-5">
          <StatCard label="Total fees" value={inr(fin.total)} icon={<Wallet size={18} />} tone="navy" />
          <StatCard label="Paid" value={inr(fin.paid)} icon={<Wallet size={18} />} tone="green" />
          <StatCard label="Pending" value={inr(fin.pending)} icon={<Wallet size={18} />} tone={fin.pending ? 'red' : 'green'} sub={fin.status} />
        </div>
      </Card>
      <Tabs tabs={TABS} value={tab} onChange={t => setSp({ tab: t }, { replace: true })} />
      <div className="mt-4">
        {tab === 'personal' && (
          <Card className="p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <D k="Full name" v={s.name} /><D k="Father's name" v={s.father} /><D k="Mother's name" v={s.mother} /><D k="Mobile" v={s.mobile} /><D k="Alternate mobile" v={s.altMobile} />
            <D k="Email" v={s.email} /><D k="Date of birth" v={s.dob ? fmtDate(s.dob) : ''} /><D k="Gender" v={s.gender === 'F' ? 'Female' : 'Male'} /><D k="Address" v={s.address} /><D k="Education" v={s.education} /><D k="Aadhaar" v={s.aadhaar ? 'XXXX XXXX ' + s.aadhaar.slice(-4) : ''} />
            <D k="Registered on" v={fmtDate(s.createdAt)} /><D k="Registered by" v={s.imported ? 'Imported from existing records' : staffName(db, s.createdBy)} />
          </Card>
        )}
        {tab === 'enrollments' && (
          <TableCard>{enrs.length === 0 ? <EmptyState title="No enrollments yet" /> : (
            <table className="w-full"><thead><tr>{['Enrollment', 'Desk', 'Slot', 'Plan', 'Start', 'Valid till', 'Fees', 'Paid', 'Pending', 'Status', 'Admission by', 'Desk assigned by', 'Left / released', 'Form'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>{enrs.map(e => { const f = enrollmentFin(db, e.id); return (
                <tr key={e.id} className="tr"><td className="td">{e.id}</td><td className="td font-semibold">{e.deskId || 'No desk'}</td><td className="td">{SLOT_NAME[e.slot]}</td><td className="td">{db.settings.plans.find(p => p.id === e.planId)?.name}</td>
                  <td className="td">{fmtDate(e.startDate)}</td><td className="td">{fmtDate(e.validTill)}</td><td className="td">{inr(e.totalFees)}</td><td className="td text-ok">{inr(f.paid)}</td><td className="td">{inr(f.pending)}</td>
                  <td className="td"><Badge tone={e.active ? 'green' : 'gray'}>{e.active ? 'Active' : `Ended ${fmtDate(e.endedAt)}`}</Badge></td><td className="td">{creditName(db, e.createdBy, e.imported)}</td><td className="td">{creditName(db, e.deskAssignedBy, e.imported)}</td><td className="td">{e.active ? '—' : <span>{fmtDate(e.endedAt)}{e.releaseReason ? <span className="text-mute"> · {e.releaseReason}</span> : null}{e.releasedBy ? <span className="text-mute"> · by {staffName(db, e.releasedBy)}</span> : null}</span>}</td><td className="td"><Button size="sm" variant="secondary" onClick={() => setForm(e.id)}>Print form</Button></td></tr>); })}</tbody></table>)}</TableCard>
        )}
        {tab === 'enrollments' && enrs.some(e => e.renewals?.length) && (
          <Card className="p-4 mt-4"><div className="font-semibold mb-2">Renewal history</div>{enrs.flatMap(e => (e.renewals ?? []).map(r => ({ e, r }))).map(({ e, r }) => <div key={r.id} className="flex flex-wrap justify-between gap-2 text-sm py-1.5 border-b border-line last:border-0"><span>{fmtDate(r.from)} → {fmtDate(r.to)} · {e.deskId || 'No desk'}</span><span className="text-mute">{inr(r.fees)} · renewed by {staffName(db, r.by)} on {fmtDate(r.date)}</span></div>)}</Card>
        )}
        {tab === 'payments' && (
          <TableCard>{pays.length === 0 ? <EmptyState title="No payments recorded" /> : (
            <table className="w-full"><thead><tr>{['Payment ID', 'Receipt', 'Date', 'Fee month', 'Amount', 'Method', 'Reference', 'Collected by'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>{pays.map(p => <tr key={p.id} className="tr"><td className="td">{p.id}</td><td className="td"><button className="text-brand font-medium" onClick={() => setRcpt(p.id)}>{p.receiptNo}</button></td><td className="td">{fmtDate(p.date)}</td><td className="td">{p.feeMonth}</td><td className="td font-semibold">{inr(p.amount)}</td><td className="td">{p.method}</td><td className="td text-mute">{p.ref || '—'}</td><td className="td">{staffName(db, p.collectedBy)}</td></tr>)}</tbody></table>)}</TableCard>
        )}
        {tab === 'receipts' && (
          pays.length === 0 ? <Card><EmptyState title="No receipts yet" /></Card> :
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{pays.map(p => (
            <Card key={p.id} className="p-4 flex items-center justify-between"><div><div className="font-semibold">{p.receiptNo}</div><div className="text-xs text-mute">{fmtDate(p.date)} · {p.method}</div><div className="text-sm font-bold mt-1">{inr(p.amount)}</div></div><Button size="sm" variant="secondary" onClick={() => setRcpt(p.id)}>View</Button></Card>))}</div>
        )}
        {tab === 'idcard' && <Card className="p-5"><IdCardView student={s} /></Card>}
      </div>
      {edit && <StudentFormModal student={s} onClose={() => setEdit(false)} />}
      {delAsk && <ConfirmDialog title="Delete this student?" confirmLabel="Yes, delete student" danger onClose={() => setDelAsk(false)} onConfirm={() => { if (act((d, by) => repo.deleteStudent(d, by, s.id), 'Student deleted. Fee records are kept.') !== undefined) nav('/admin/students'); }}
        message={<>Delete <b>{s.name}</b> ({s.id})? The student and all their enrollments disappear from the lists and the desk is freed. <b>Every payment and receipt is kept</b> in Payments, Receipts and Reports. This cannot be undone from the app.</>} />}
      {confirm && <DeactivateModal student={s} en={en} onClose={() => setConfirm(false)} />}
      {penalty && en && <PenaltyModal student={s} en={en} onClose={() => setPenalty(false)} />}
      {release && en && <ReleaseModal en={en} onClose={() => setRelease(false)} />}
      {form && <AdmissionDocsModal enrollmentId={form} onClose={() => setForm(null)} />}
      {rcpt && <ReceiptModal paymentId={rcpt} onClose={() => setRcpt(null)} />}
    </div>
  );
}
