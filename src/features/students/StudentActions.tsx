import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Button, Field, Input, Modal, Select } from '../../components/ui';
import * as repo from '../../services/demo/repository';
import { admissionDate, enrollmentFin } from '../../services/demo/selectors';
import { fmtDate, inr, toPaise, todayStr } from '../../utils/format';
import { DEPOSIT_MONTHS, depositPolicy } from '../../utils/fees';
import type { Enrollment, PayMethod, Student } from '../../types';

const REASONS = ['Chair broken', 'Desk / table damaged', 'Library property damaged', 'Lost ID card', 'Late fee', 'Other'];
const METHODS: PayMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other'];

/** Charge a penalty (broken chair, damage …) to a student. It is added to their fees and can be collected at once. */
export function PenaltyModal({ student, en, onClose }: { student: Student; en: Enrollment; onClose: () => void }) {
  const { act } = useApp();
  const [reason, setReason] = useState(REASONS[0]); const [other, setOther] = useState(''); const [amount, setAmount] = useState('');
  const [now, setNow] = useState(true); const [method, setMethod] = useState<PayMethod>('Cash'); const [ref, setRef] = useState('');
  const text = reason === 'Other' ? other : reason; const amt = toPaise(amount);
  const submit = () => {
    const r = act((d, by) => repo.addPenalty(d, by, en.id, { amount: amt, reason: text, collectNow: now ? { method, ref } : undefined }), now ? 'Penalty collected.' : 'Penalty added to pending fees.');
    if (r) onClose();
  };
  return (
    <Modal onClose={onClose} size="md" title={`Add penalty — ${student.name}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!(amt > 0) || !text.trim() || (now && method !== 'Cash' && !ref.trim())} onClick={submit}>{now ? 'Add & collect' : 'Add to pending'}</Button></>}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Reason *"><Select value={reason} onChange={e => setReason(e.target.value)}>{REASONS.map(r => <option key={r}>{r}</option>)}</Select></Field>
        <Field label="Penalty amount (₹) *"><Input type="number" min={0} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        {reason === 'Other' && <Field label="Describe *" className="sm:col-span-2"><Input value={other} onChange={e => setOther(e.target.value)} placeholder="What happened?" /></Field>}
        <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={now} onChange={e => setNow(e.target.checked)} />Collect the penalty now (otherwise it is added to Pending)</label>
        {now && <><Field label="Payment method"><Select value={method} onChange={e => setMethod(e.target.value as PayMethod)}>{METHODS.map(m => <option key={m}>{m}</option>)}</Select></Field>
          <Field label={method === 'Cash' ? 'Reference (optional)' : 'Reference *'}><Input value={ref} onChange={e => setRef(e.target.value)} /></Field></>}
      </div>
    </Modal>
  );
}

/** Deactivate a student. Shows the deposit policy: returned only after 3 months of study. */
export function DeactivateModal({ student, en, onClose }: { student: Student; en?: Enrollment; onClose: () => void }) {
  const { db, act } = useApp();
  const mine = db.enrollments.filter(e => e.studentId === student.id);
  const ref = en ?? [...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const first = admissionDate(db, student.id) || ref?.startDate;
  const deposit = mine.length ? ([...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0].deposit ?? 0) : 0;
  const pol = first ? depositPolicy(first, todayStr()) : null;
  const [refund, setRefund] = useState(!!pol?.eligible);
  const pending = en ? enrollmentFin(db, en.id).pending : 0;
  const submit = () => { if (act((d, by) => repo.setStudentActive(d, by, student.id, false, deposit > 0 ? refund : undefined), 'Student deactivated.') !== undefined) onClose(); };
  return (
    <Modal onClose={onClose} size="md" title="Deactivate student?"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" onClick={submit}>Deactivate{deposit > 0 ? (refund ? ` & return ${inr(deposit)}` : ' (deposit forfeited)') : ''}</Button></>}>
      <p className="text-sm">{student.name} will be marked inactive{en?.deskId ? <> and desk <b>{en.deskId}</b> will be released</> : null}. History is preserved.</p>
      {pending > 0 && <div className="mt-3 rounded-xl bg-warn/10 border border-warn/30 text-sm p-3 flex gap-2"><AlertTriangle size={16} className="text-warn shrink-0 mt-0.5" />Pending fees of <b>{inr(pending)}</b> are still unpaid.</div>}
      {deposit > 0 && pol && (
        <div className="mt-4 rounded-xl border border-line p-4 text-sm space-y-3">
          <div className="font-semibold">Deposit {inr(deposit)}</div>
          <div className="text-mute">Admission {first ? fmtDate(first) : '—'} · <b className="text-ink">{pol.months} month{pol.months === 1 ? '' : 's'}</b> completed. Policy: the deposit is returned only after {DEPOSIT_MONTHS} months{pol.eligible ? '' : ` (from ${fmtDate(pol.eligibleFrom)})`}.</div>
          {pol.eligible
            ? <div className="flex gap-2 text-ok"><CheckCircle2 size={16} className="shrink-0 mt-0.5" />Student has completed {DEPOSIT_MONTHS} months as per policy — return {inr(deposit)} deposit.</div>
            : <div className="flex gap-2 text-bad"><AlertTriangle size={16} className="shrink-0 mt-0.5" />Less than {DEPOSIT_MONTHS} months completed — deposit is <b>not returned</b> as per policy.</div>}
          <Select value={refund ? 'return' : 'forfeit'} onChange={e => setRefund(e.target.value === 'return')}>
            <option value="return">Return deposit {inr(deposit)}</option><option value="forfeit">Do not return (forfeit)</option>
          </Select>
          {refund !== pol.eligible && <div className="text-xs text-warn">You are overriding the policy.</div>}
        </div>)}
    </Modal>
  );
}
