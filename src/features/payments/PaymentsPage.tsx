import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarClock, MessageCircle, RefreshCw, Search, Wallet } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Tabs, TableCard, Textarea, cx } from '../../components/ui';
import { enrollmentFin, staffName, studentById } from '../../services/demo/selectors';
import * as repo from '../../services/demo/repository';
import { addDays, CATEGORY_LABEL, daysBetween, fmtDate, inr, SLOT_NAME, toPaise, todayStr, enrCategory } from '../../utils/format';
import type { Enrollment, PayMethod, Student } from '../../types';
import { ReceiptModal } from '../receipts/ReceiptsPage';
import { usePlan } from '../enrollments/usePlan';
import { GRACE_DAY, lateDays, monthlyFee, planPrice, slotFee } from '../../utils/fees';
import { openWhatsApp } from '../../utils/whatsapp';
import { WaFallback } from '../../components/WaFallback';

const METHODS: PayMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other'];
const KIND = { admission: 'Admission', renewal: 'Renewal', instalment: 'Instalment' } as const;

function validity(en: Enrollment) {
  const d = daysBetween(todayStr(), en.validTill);
  if (d < 0) return { tone: 'red' as const, text: `Expired ${-d} day${d === -1 ? '' : 's'} ago`, d };
  if (d <= 7) return { tone: 'orange' as const, text: d === 0 ? 'Expires today' : `Expires in ${d} day${d === 1 ? '' : 's'}`, d };
  return { tone: 'green' as const, text: `Valid till ${fmtDate(en.validTill)}`, d };
}

function CollectForm({ en, onDone }: { en: Enrollment; onDone: (paymentId: string) => void }) {
  const { db, act } = useApp(); const fin = enrollmentFin(db, en.id);
  const [amount, setAmount] = useState(String(fin.pending / 100)); const [date, setDate] = useState(todayStr()); const [method, setMethod] = useState<PayMethod>('Cash');
  const [ref, setRef] = useState(''); const [month, setMonth] = useState(todayStr().slice(0, 7)); const [notes, setNotes] = useState('');
  const amt = toPaise(amount);
  const submit = () => { const p = act((d, by) => repo.recordPayment(d, by, { studentId: en.studentId, enrollmentId: en.id, amount: amt, date, method, ref, feeMonth: month, notes, kind: 'instalment' }), 'Payment recorded.'); if (p) onDone(p.id); };
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label="Amount to collect (₹) *" hint={amt > 0 ? `Balance after payment: ${inr(Math.max(0, fin.pending - amt))}` : `Pending: ${inr(fin.pending)}`} error={amt > fin.pending ? 'Exceeds pending balance' : undefined}><Input type="number" min={0} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Payment date"><Input type="date" max={todayStr()} value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label="Payment method"><Select value={method} onChange={e => setMethod(e.target.value as PayMethod)}>{METHODS.map(m => <option key={m}>{m}</option>)}</Select></Field>
      <Field label={method === 'Cash' ? 'Transaction reference (optional)' : 'Transaction reference *'}><Input value={ref} onChange={e => setRef(e.target.value)} /></Field>
      <Field label="Fee month"><Input type="month" value={month} onChange={e => setMonth(e.target.value)} /></Field>
      <Field label="Notes"><Textarea rows={1} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <div className="sm:col-span-2 flex justify-end"><Button icon={<Wallet size={16} />} onClick={submit} disabled={!(amt > 0) || amt > fin.pending}>Collect payment & generate receipt</Button></div>
    </div>
  );
}

function RenewForm({ en, onDone }: { en: Enrollment; onDone: (paymentId?: string) => void }) {
  const { db, act, toast } = useApp(); const fin = enrollmentFin(db, en.id);
  const expired = en.validTill < todayStr();
  const monthly = monthlyFee(en.deskId);
  const p = usePlan(db.settings.plans, en.slot, addDays(en.validTill, 1), en.planId, monthly);
  const [pay, setPay] = useState(''); const [date, setDate] = useState(todayStr()); const [method, setMethod] = useState<PayMethod>('Cash'); const [ref, setRef] = useState(''); const [notes, setNotes] = useState('');
  const [penalty, setPenalty] = useState(''); const [pnote, setPnote] = useState('');
  const late = lateDays(addDays(en.validTill, 1), todayStr());
  const pen = toPaise(penalty);
  const fees = toPaise(p.total); const payNow = pay === '' ? fees + pen : toPaise(pay);
  const dueTotal = fin.pending + fees + pen;
  const submit = () => {
    const r = act((d, by) => repo.renewEnrollment(d, by, { enrollmentId: en.id, planId: p.planId, start: p.start, validTill: p.validTill, fees, payNow, date, method, ref, notes, penalty: pen, penaltyNote: pnote || (late ? `Late fee (${late} day${late === 1 ? '' : 's'})` : 'Penalty') }), 'Renewed successfully.');
    if (r) { if (r.payment) onDone(r.payment.id); else { toast('info', 'Renewed with no payment — the amount shows as pending.'); onDone(); } }
  };
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-tint p-3 text-sm flex flex-wrap gap-x-6 gap-y-1">
        <span>Current validity: <b>{fmtDate(en.validTill)}</b></span><span>New period: <b>{fmtDate(p.start)} → {fmtDate(p.validTill)}</b></span>
        {fin.pending > 0 && <span className="text-bad">Old pending {inr(fin.pending)} carries over</span>}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Fee plan for new period"><Select value={p.planId} onChange={e => p.setPlanId(e.target.value)}>{p.plans.map(x => <option key={x.id} value={x.id}>{x.name} — {inr(monthly ? planPrice(slotFee(monthly, en.slot), x.months) : x.price)}</option>)}</Select></Field>
        <Field label="Period starts on"><Input type="date" value={p.start} onChange={e => p.setStart(e.target.value)} /></Field>
        <Field label="Valid till"><Input type="date" value={p.validTill} onChange={e => p.setValidTill(e.target.value)} /></Field>
        <Field label="Fee for new period (₹)" ><Input type="number" min={0} value={p.total} onChange={e => { p.setTotal(e.target.value); setPay(''); }} /></Field>
        {late > 0 && <div className="sm:col-span-2 rounded-xl bg-warn/10 border border-warn/30 text-sm p-3"><b className="text-warn">Late by {late} day{late === 1 ? '' : 's'}</b> — the fee is due by the {GRACE_DAY}rd of the month. Enter a late penalty below; it is collected together with the fee.</div>}
        <Field label={late > 0 ? `Late penalty (₹) — ${late} day${late === 1 ? '' : 's'} late` : 'Penalty (₹, optional)'}><Input type="number" min={0} value={penalty} onChange={e => { setPenalty(e.target.value); setPay(''); }} placeholder="0" /></Field>
        <Field label="Penalty reason"><Input value={pnote} onChange={e => setPnote(e.target.value)} placeholder={late > 0 ? `Late fee (${late} days)` : 'e.g. chair broken'} /></Field>
        <Field label="Collect now (₹)" hint={`Total due incl. old pending: ${inr(dueTotal)} · balance after: ${inr(Math.max(0, dueTotal - payNow))}`} error={payNow > dueTotal ? 'More than total due' : undefined}><Input type="number" min={0} value={pay === '' ? String((fees + pen) / 100) : pay} onChange={e => setPay(e.target.value)} /></Field>
        <Field label="Payment date"><Input type="date" max={todayStr()} value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Payment method"><Select value={method} onChange={e => setMethod(e.target.value as PayMethod)}>{METHODS.map(m => <option key={m}>{m}</option>)}</Select></Field>
        <Field label={method === 'Cash' || payNow === 0 ? 'Transaction reference (optional)' : 'Transaction reference *'}><Input value={ref} onChange={e => setRef(e.target.value)} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea rows={1} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>
      <div className="flex justify-end"><Button icon={<RefreshCw size={16} />} disabled={fees <= 0 || payNow > dueTotal || payNow < 0} onClick={submit}>Renew & {payNow > 0 ? 'collect payment' : 'save'}</Button></div>
    </div>
  );
}

export default function PaymentsPage() {
  const { db, toast } = useApp(); const [sp] = useSearchParams();
  const [q, setQ] = useState(''); const [sid, setSid] = useState(sp.get('student') ?? '');
  const [mode, setMode] = useState<'collect' | 'renew' | null>(null); const [receipt, setReceipt] = useState<string | null>(null);

  const enOf = (s: string) => { const l = db.enrollments.filter(e => e.studentId === s && !e.deleted).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); return l.find(e => e.active) ?? l[0]; };
  const hits = useMemo(() => { const t = q.trim().toLowerCase(); return t ? db.students.filter(s => !s.deleted && (s.name + s.id + s.mobile).toLowerCase().includes(t)).slice(0, 8) : []; }, [db.students, q]);
  const due = useMemo(() => db.enrollments.filter(e => e.active).map(e => ({ e, fin: enrollmentFin(db, e.id), v: validity(e) })).filter(x => x.fin.pending > 0 || x.v.d <= 7).sort((a, b) => a.v.d - b.v.d).slice(0, 10), [db]);
  const st = studentById(db, sid); const en = st ? enOf(st.id) : undefined; const fin = en ? enrollmentFin(db, en.id) : null; const v = en ? validity(en) : null;
  const m = mode ?? (fin && fin.pending > 0 ? 'collect' : 'renew');
  const pays = db.payments.filter(p => p.studentId === sid).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pick = (s: Student) => { setSid(s.id); setMode(null); setQ(''); };
  const [waRem, setWaRem] = useState<{ mobile: string; text: string } | null>(null);
  const remind = (s: Student, e: Enrollment, pending: number) => { const text = `Hello ${s.name}, this is a reminder from ${db.settings.institution.name}. ${validity(e).d < 0 ? 'Your desk validity ended on ' + fmtDate(e.validTill) + '. ' : 'Your desk validity ends on ' + fmtDate(e.validTill) + '. '}${pending > 0 ? 'Pending fees: ' + inr(pending) + '. ' : ''}Please visit the library to renew. Thank you.`; setWaRem({ mobile: s.mobile, text }); openWhatsApp(s.mobile, text); };
  const recent = [...db.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);

  return (
    <div>
      <PageHeader title="Payments" subtitle="Collect pending fees or renew a student for the next month" />
      {waRem && <WaFallback mobile={waRem.mobile} text={waRem.text} onCopied={() => toast('ok', 'Message copied.')} />}
      <Card className="p-4 mb-4">
        <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input className="pl-9 h-11" placeholder="Search student by name, ID or mobile…" value={q} onChange={e => setQ(e.target.value)} /></div>
        {hits.length > 0 && (
          <div className="mt-2 divide-y divide-line border border-line rounded-xl overflow-hidden">
            {hits.map(s => { const e = enOf(s.id); const f = e ? enrollmentFin(db, e.id) : null; const vv = e?.active ? validity(e) : null; return (
              <button key={s.id} onClick={() => pick(s)} className="w-full flex items-center gap-3 p-3 text-left hover:bg-tint transition">
                <Avatar name={s.name} photo={s.photo} size={36} />
                <div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{s.name} <span className="text-mute font-normal">· {s.id}</span></div><div className="text-xs text-mute">{e ? `${e.deskId || 'No desk'} · ${e.active ? '' : 'ended · '}` : 'No enrollment'}{vv?.text}</div></div>
                {f && f.pending > 0 && <Badge tone="red">Due {inr(f.pending)}</Badge>}{vv && vv.d <= 7 && <Badge tone={vv.tone}>Renewal due</Badge>}
              </button>); })}
          </div>)}
        {q.trim() && hits.length === 0 && <p className="text-sm text-mute mt-3">No student matches “{q}”.</p>}
      </Card>

      {!st && (
        <Card className="mb-6 overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 font-semibold"><CalendarClock size={18} className="text-warn" />Dues & renewals ({due.length})</div>
          {due.length === 0 ? <EmptyState title="No one is due" text="Nobody has pending fees or an expiring validity right now." /> : (
            <div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Student', 'Desk', 'Validity', 'Pending', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>{due.map(({ e, fin: f, v: vv }) => { const s = studentById(db, e.studentId)!; return (
                <tr key={e.id} className="tr"><td className="td"><div className="flex items-center gap-2"><Avatar name={s.name} photo={s.photo} size={28} />{s.name}</div></td><td className="td font-semibold">{e.deskId || 'No desk'}</td>
                  <td className="td"><Badge tone={vv.tone}>{vv.text}</Badge></td><td className={cx('td', f.pending ? 'text-bad font-semibold' : 'text-mute')}>{inr(f.pending)}</td>
                  <td className="td"><div className="flex gap-2"><Button size="sm" onClick={() => pick(s)}>Collect / Renew</Button><Button size="sm" variant="secondary" icon={<MessageCircle size={13} />} onClick={() => remind(s, e, f.pending)}>Remind</Button></div></td></tr>); })}</tbody></table></div>)}
        </Card>)}

      {st && (
        <div className="grid xl:grid-cols-[340px_1fr] gap-4 mb-6">
          <Card className="p-5 self-start space-y-3">
            <div className="flex items-center gap-3"><Avatar name={st.name} photo={st.photo} size={52} /><div className="min-w-0"><div className="font-semibold truncate">{st.name}</div><div className="text-xs text-mute">{st.id} · {st.mobile}</div></div></div>
            {en ? (<>
              <div className="flex flex-wrap gap-1.5"><Badge tone="navy">{en.deskId || 'No desk'} · {enrCategory(en)}</Badge><Badge>{SLOT_NAME[en.slot]}</Badge>{en.active ? v && <Badge tone={v.tone}>{v.text}</Badge> : <Badge tone="gray">Desk released</Badge>}</div>
              <dl className="text-sm space-y-1.5">
                <div className="flex justify-between"><dt className="text-mute">Current period</dt><dd>{fmtDate(en.renewals?.length ? en.renewals[en.renewals.length - 1].from : en.startDate)} → {fmtDate(en.validTill)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">Total fees (all periods)</dt><dd className="font-medium">{inr(fin!.total)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">Paid</dt><dd className="text-ok font-medium">{inr(fin!.paid)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">Pending</dt><dd className={fin!.pending ? 'text-bad font-bold' : 'font-medium'}>{inr(fin!.pending)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">Renewals so far</dt><dd>{en.renewals?.length ?? 0}</dd></div>
              </dl>
              <Button variant="secondary" size="sm" className="w-full" icon={<MessageCircle size={14} />} onClick={() => remind(st, en, fin!.pending)}>WhatsApp reminder</Button>
            </>) : <p className="text-sm text-mute">No enrollment yet.</p>}
            <Button variant="ghost" size="sm" className="w-full" onClick={() => { setSid(''); setMode(null); }}>Choose another student</Button>
          </Card>

          <Card className="p-5">
            {!en ? <EmptyState title="Not enrolled" text="Enroll this student on a desk first." action={<Link to={`/admin/enrollments/new?student=${st.id}`}><Button>Enroll student</Button></Link>} />
              : !en.active ? <EmptyState title="Desk assignment has ended" text={`${st.name} left desk ${en.deskId || 'No desk'}${en.endedAt ? ' on ' + fmtDate(en.endedAt) : ''}. ${fin!.pending > 0 ? 'Pending ' + inr(fin!.pending) + ' can still be collected below. ' : ''}To continue studying, enroll them on a desk again.`} action={<div className="flex gap-2 justify-center"><Link to={`/admin/enrollments/new?student=${st.id}`}><Button>Enroll again</Button></Link></div>} />
              : (<>
                <Tabs value={m} onChange={setMode} tabs={[{ id: 'collect', label: `Collect pending${fin!.pending ? ' · ' + inr(fin!.pending) : ''}` }, { id: 'renew', label: 'Renew / next month' }]} />
                <div className="mt-4">
                  {m === 'collect' ? (fin!.pending === 0 ? <div className="rounded-xl bg-ok/10 text-ok text-sm p-4">Nothing pending for the current period. Use <b>Renew / next month</b> to collect the next month's fee.</div> : <CollectForm key={en.id + fin!.paid} en={en} onDone={id => setReceipt(id)} />)
                    : <RenewForm key={en.id + en.validTill} en={en} onDone={id => id && setReceipt(id)} />}
                </div></>)}
            {en && !en.active && fin!.pending > 0 && <div className="mt-4"><CollectForm key={en.id + fin!.paid} en={en} onDone={id => setReceipt(id)} /></div>}
          </Card>

          <Card className="xl:col-span-2 overflow-hidden">
            <div className="px-4 py-3 font-semibold">Payments so far ({pays.length})</div>
            <div className="overflow-x-auto">{pays.length === 0 ? <EmptyState title="No payments yet" /> : (
              <table className="w-full"><thead><tr>{['Date', 'Receipt', 'Type', 'Period', 'Amount', 'Method', 'Collected by', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
                <tbody>{pays.map(p => <tr key={p.id} className="tr"><td className="td">{fmtDate(p.date)}</td><td className="td font-medium">{p.receiptNo}</td><td className="td"><Badge tone={p.kind === 'renewal' ? 'blue' : 'gray'}>{KIND[p.kind ?? (p.notes === 'Initial payment' ? 'admission' : 'instalment')]}</Badge></td><td className="td">{p.period ?? p.feeMonth}</td><td className="td font-semibold">{inr(p.amount)}</td><td className="td">{p.method}</td><td className="td">{staffName(db, p.collectedBy)}</td><td className="td"><Button size="sm" variant="secondary" onClick={() => setReceipt(p.id)}>Receipt</Button></td></tr>)}</tbody></table>)}</div>
          </Card>
        </div>)}

      {!st && (<><h2 className="font-semibold mb-2">Recent payments</h2>
        <TableCard><table className="w-full"><thead><tr>{['Receipt', 'Student', 'Date', 'Type', 'Amount', 'Method', 'Collected by', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{recent.map(p => <tr key={p.id} className="tr"><td className="td font-medium">{p.receiptNo}</td><td className="td">{studentById(db, p.studentId)?.name}</td><td className="td">{fmtDate(p.date)}</td><td className="td">{KIND[p.kind ?? (p.notes === 'Initial payment' ? 'admission' : 'instalment')]}</td><td className="td font-semibold">{inr(p.amount)}</td><td className="td">{p.method}</td><td className="td">{staffName(db, p.collectedBy)}</td><td className="td"><Button size="sm" variant="secondary" onClick={() => setReceipt(p.id)}>Receipt</Button></td></tr>)}</tbody></table></TableCard></>)}
      {receipt && <ReceiptModal paymentId={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

