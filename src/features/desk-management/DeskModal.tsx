import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, History, Hammer, Pencil, Phone, Plus, UserCheck, UserPlus, Wrench, XCircle } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Badge, Button, ConfirmDialog, Field, Input, Modal, Select, Textarea } from '../../components/ui';
import { StatusBadge } from './parts';
import { CATEGORY_LABEL, fmtDate, inr, SHIFTS, SLOT_NAME, slotsConflict, todayStr, addDays } from '../../utils/format';
import { enrollmentFin, studentById } from '../../services/demo/selectors';
import * as repo from '../../services/demo/repository';
import type { Enrollment, Slot } from '../../types';
import { usePlan } from '../enrollments/usePlan';
import { toPaise } from '../../utils/format';
import { isPremiumDesk, monthlyFee, periodFee, planPrice, slotFee } from '../../utils/fees';

export function AssignModal({ deskId, reservationId, onClose }: { deskId: string; reservationId?: string; onClose: () => void }) {
  const { db, deskMap, act } = useApp();
  const info = deskMap.get(deskId)!;
  const free = SHIFTS.filter(s => !info.enrollments.some(e => slotsConflict(e.slot, s)));
  const [slot, setSlot] = useState<Slot>(free[0] ?? 'morning');
  const [q, setQ] = useState(''); const [sid, setSid] = useState('');
  const monthly = monthlyFee(deskId);
  const p = usePlan(db.settings.plans, slot, undefined, undefined, monthly);
  const [notes, setNotes] = useState('');
  /* students with no desk at all, and students admitted without a desk (they are given this desk) */
  const waitingEnr = (id: string) => db.enrollments.find(e => e.studentId === id && e.active && !e.deskId);
  const candidates = db.students.filter(s => s.active && !db.enrollments.some(e => e.studentId === s.id && e.active && e.deskId) &&
    (info.desk.category !== 'girls' || s.gender === 'F') && (!q || (s.name + s.id + s.mobile).toLowerCase().includes(q.toLowerCase())));
  const submit = () => {
    const w = waitingEnr(sid);
    const r = w ? act((d, by) => repo.moveToDesk(d, by, w.id, deskId), `Desk ${deskId} assigned.`) : act((d, by) => repo.assignDesk(d, by, { studentId: sid, deskId, slot, planId: p.planId, totalFees: toPaise(p.total), startDate: p.start, validTill: p.validTill, notes, reservationId }), `Desk ${deskId} assigned.`);
    if (r) onClose();
  };
  return (
    <Modal title={`Assign student to ${deskId}`} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={!sid} icon={<UserCheck size={16} />}>Assign Desk</Button></>}>
      <div className="space-y-4">
        {free.length === 0 && <div className="text-sm text-bad">This desk has no free time slot.</div>}
        <Field label="Find student" hint={info.desk.category === 'girls' ? 'Only female students are listed for the Girls category.' : 'Only students without an active desk are listed.'}>
          <Input placeholder="Search by name, ID or mobile" value={q} onChange={e => setQ(e.target.value)} />
        </Field>
        <Field label={`Student (${candidates.length} matches)`}>
          <Select value={sid} onChange={e => setSid(e.target.value)} size={1}>
            <option value="">— Select student —</option>
            {candidates.slice(0, 80).map(s => <option key={s.id} value={s.id}>{s.name} · {s.id}{waitingEnr(s.id) ? ' · waiting (no desk)' : ''}</option>)}
          </Select>
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Time slot">
            <Select value={slot} onChange={e => setSlot(e.target.value as Slot)}>
              {SHIFTS.map(s => <option key={s} value={s} disabled={!free.includes(s)}>{SLOT_NAME[s]}{!free.includes(s) ? ' — taken' : ''}</option>)}
            </Select>
          </Field>
          <Field label="Fee plan"><Select value={p.planId} onChange={e => p.setPlanId(e.target.value)}>{p.plans.map(x => <option key={x.id} value={x.id}>{x.name} — {inr(monthly ? planPrice(slotFee(monthly, slot), x.months) : x.price)}</option>)}</Select></Field>
          <Field label="Start date"><Input type="date" value={p.start} onChange={e => p.setStart(e.target.value)} /></Field>
          <Field label="Valid till"><Input type="date" value={p.validTill} onChange={e => p.setValidTill(e.target.value)} /></Field>
          <Field label="Total fees (₹)"><Input type="number" min={0} value={p.total} onChange={e => p.setTotal(e.target.value)} /></Field>
        </div>
        <Field label="Notes"><Textarea value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export function ReleaseModal({ en, onClose }: { en: Enrollment; onClose: () => void }) {
  const { db, act } = useApp();
  const st = studentById(db, en.studentId);
  const [reason, setReason] = useState('Left the library'); const [note, setNote] = useState(''); const [date, setDate] = useState(todayStr());
  return (
    <Modal title={`Release desk ${en.deskId || 'No desk'}`} size="sm" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button variant="danger" onClick={() => { if (act((d, by) => repo.releaseDesk(d, by, en.id, { reason: note ? `${reason} (${note})` : reason, date }), `Desk ${en.deskId || 'No desk'} released — it can now be assigned to someone else.`) !== undefined) onClose(); }}>Release desk</Button></>}>
      <div className="space-y-3">
        <div className="rounded-xl bg-tint p-3 text-sm"><b>{st?.name}</b> will no longer hold desk <b>{en.deskId || 'No desk'}</b>. The student's profile, admission form, payments and receipts are <b>kept</b>, and they can be enrolled again on any desk later.</div>
        <Field label="Reason"><Select value={reason} onChange={e => setReason(e.target.value)}>{['Left the library', 'Exam completed', 'Shifted to another city', 'Fees not paid', 'Moved to another desk', 'Other'].map(r => <option key={r}>{r}</option>)}</Select></Field>
        <Field label="Leaving date"><Input type="date" max={todayStr()} min={en.startDate} value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Note (optional)"><Input value={note} onChange={e => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function EditAssignment({ en, onClose }: { en: Enrollment; onClose: () => void }) {
  const { act } = useApp();
  const [slot, setSlot] = useState<Slot>(en.slot); const [valid, setValid] = useState(en.validTill); const [total, setTotal] = useState(String(en.totalFees / 100));
  return (
    <Modal title={`Edit assignment — ${en.deskId || 'No desk'}`} size="sm" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button onClick={() => { if (act((d, by) => repo.updateAssignment(d, by, en.id, { slot, validTill: valid, totalFees: toPaise(total) }), 'Assignment updated.')) onClose(); }}>Save</Button></>}>
      <div className="space-y-3">
        <Field label="Shift"><Select value={slot} onChange={e => setSlot(e.target.value as Slot)}>{(en.slot === 'full' ? ['full' as Slot, ...SHIFTS] : SHIFTS).map(s => <option key={s} value={s}>{SLOT_NAME[s]}</option>)}</Select></Field>
        <Field label="Valid till"><Input type="date" value={valid} onChange={e => setValid(e.target.value)} /></Field>
        <Field label="Total fees (₹)"><Input type="number" value={total} onChange={e => setTotal(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function DeskModal({ deskId, onClose }: { deskId: string; onClose: () => void }) {
  const { db, deskMap, act } = useApp();
  const nav = useNavigate();
  const [sub, setSub] = useState<null | 'assign' | 'reserve' | { edit: Enrollment } | { release: Enrollment } | 'maint' | 'unmaint' | 'cancelres'>(null);
  const info = deskMap.get(deskId);
  const [rv, setRv] = useState({ name: '', mobile: '', until: addDays(todayStr(), 3), note: '' });
  if (!info) return null;
  const { desk, status } = info;
  const freeSlot = SHIFTS.some(s => !info.enrollments.some(e => slotsConflict(e.slot, s))) && status === 'occupied';

  return (
    <>
      <Modal onClose={onClose} size="md" title={<span className="flex items-center gap-2">Desk {desk.id} <StatusBadge status={status} /></span>}
        footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm mb-4">
          <div><div className="text-xs text-mute">Category</div><b>{CATEGORY_LABEL[desk.category]}</b></div>
          <div><div className="text-xs text-mute">Section</div><b>Section {desk.section}</b></div>
          <div><div className="text-xs text-mute">Desk number</div><b>{desk.id}</b></div>
          <div><div className="text-xs text-mute">Monthly fee</div><b className={isPremiumDesk(desk.id) ? 'text-[#B57F0E]' : ''}>{inr(monthlyFee(desk.id))}{isPremiumDesk(desk.id) ? ' ★' : ''}</b></div>
        </div>

        {status === 'occupied' && info.enrollments.map(en => {
          const st = studentById(db, en.studentId)!; const fin = enrollmentFin(db, en.id);
          return (
            <div key={en.id} className="border border-line rounded-xl p-4 mb-3">
              <div className="flex items-center gap-3 mb-3">
                <Avatar name={st.name} photo={st.photo} size={56} />
                <div className="min-w-0"><div className="font-semibold truncate">{st.name}</div><div className="text-xs text-mute">{st.id}</div>
                  <a href={`tel:${st.mobile}`} className="text-xs text-brand inline-flex items-center gap-1 mt-0.5"><Phone size={11} />{st.mobile}</a></div>
                <Badge tone={fin.status === 'Paid' ? 'green' : fin.status === 'Pending' ? 'red' : 'orange'} className="ml-auto">{fin.status}</Badge>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div><dt className="text-xs text-mute">Enrollment date</dt><dd>{fmtDate(en.startDate)}</dd></div>
                <div><dt className="text-xs text-mute">Valid till</dt><dd className={en.validTill < todayStr() ? 'text-bad font-medium' : ''}>{fmtDate(en.validTill)}</dd></div>
                <div><dt className="text-xs text-mute">Assigned time</dt><dd>{SLOT_NAME[en.slot]}</dd></div>
                <div><dt className="text-xs text-mute">Fee plan</dt><dd>{db.settings.plans.find(p => p.id === en.planId)?.name ?? '—'} · {inr(en.totalFees)}</dd></div>
                <div><dt className="text-xs text-mute">Paid</dt><dd>{inr(fin.paid)}</dd></div>
                <div><dt className="text-xs text-mute">Pending fees</dt><dd className={fin.pending ? 'text-bad font-semibold' : 'text-ok font-semibold'}>{inr(fin.pending)}</dd></div>
              </dl>
              <div className="flex flex-wrap gap-2 mt-4">
                <Button size="sm" variant="secondary" icon={<UserCheck size={14} />} onClick={() => nav(`/admin/students/${st.id}`)}>View Student</Button>
                <Button size="sm" variant="secondary" icon={<Pencil size={14} />} onClick={() => setSub({ edit: en })}>Edit Assignment</Button>
                <Button size="sm" variant="secondary" icon={<History size={14} />} onClick={() => nav(`/admin/students/${st.id}?tab=payments`)}>Payment History</Button>
                <Button size="sm" variant="danger" icon={<ArrowRightLeft size={14} />} onClick={() => setSub({ release: en })}>Release Desk</Button>
              </div>
            </div>
          );
        })}
        {freeSlot && <Button variant="secondary" className="w-full" icon={<Plus size={16} />} onClick={() => setSub('assign')}>Assign another student to the free time slot</Button>}

        {status === 'available' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-brand/[.07] border border-brand/20 p-4 text-sm">This desk is available for the Morning and Night shifts · {inr(monthlyFee(desk.id))} / month.</div>
            <div className="flex flex-wrap gap-2">
              <Button icon={<UserCheck size={16} />} onClick={() => setSub('assign')}>Assign Student</Button>
              <Button variant="secondary" icon={<UserPlus size={16} />} onClick={() => { nav(`/admin/enrollments/new?desk=${desk.id}`); onClose(); }}>New Enrollment</Button>
              <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setSub('reserve')}>Reserve</Button>
              <Button variant="ghost" icon={<Wrench size={16} />} onClick={() => setSub('maint')}>Mark Maintenance</Button>
            </div>
          </div>
        )}

        {status === 'reserved' && info.reservation && (
          <div className="space-y-4">
            <div className="rounded-xl bg-warn/10 border border-warn/30 p-4 text-sm space-y-1">
              <div className="font-semibold">Reserved for {info.reservation.name}</div>
              <div className="text-mute">Mobile: {info.reservation.mobile} · Held until {fmtDate(info.reservation.until)}</div>
              {info.reservation.note && <div className="text-mute">Note: {info.reservation.note}</div>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button icon={<UserPlus size={16} />} onClick={() => { nav(`/admin/enrollments/new?desk=${desk.id}&reservation=${info.reservation!.id}&name=${encodeURIComponent(info.reservation!.name)}&mobile=${info.reservation!.mobile}`); onClose(); }}>Convert to Enrollment</Button>
              <Button variant="danger" icon={<XCircle size={16} />} onClick={() => setSub('cancelres')}>Cancel Reservation</Button>
            </div>
          </div>
        )}

        {status === 'maintenance' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-bad/[.07] border border-bad/30 p-4 text-sm">This desk is under maintenance and cannot be assigned.</div>
            <Button variant="success" icon={<Hammer size={16} />} onClick={() => setSub('unmaint')}>Set Available</Button>
          </div>
        )}
      </Modal>

      {sub === 'assign' && <AssignModal deskId={deskId} onClose={() => setSub(null)} />}
      {sub === 'reserve' && (
        <Modal title={`Reserve ${deskId}`} size="sm" onClose={() => setSub(null)} footer={<><Button variant="secondary" onClick={() => setSub(null)}>Cancel</Button>
          <Button onClick={() => { if (act((d, by) => repo.reserveDesk(d, by, { deskId, ...rv }), `${deskId} reserved.`)) setSub(null); }}>Reserve</Button></>}>
          <div className="space-y-3">
            <Field label="Name"><Input value={rv.name} onChange={e => setRv({ ...rv, name: e.target.value })} /></Field>
            <Field label="Mobile"><Input inputMode="numeric" maxLength={10} value={rv.mobile} onChange={e => setRv({ ...rv, mobile: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Hold until"><Input type="date" min={todayStr()} value={rv.until} onChange={e => setRv({ ...rv, until: e.target.value })} /></Field>
            <Field label="Note"><Input value={rv.note} onChange={e => setRv({ ...rv, note: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {sub && typeof sub === 'object' && 'edit' in sub && <EditAssignment en={sub.edit} onClose={() => setSub(null)} />}
      {sub && typeof sub === 'object' && 'release' in sub && <ReleaseModal en={(sub as { release: Enrollment }).release} onClose={() => setSub(null)} />}
      {sub === 'maint' && <ConfirmDialog title="Mark under maintenance?" message={`Desk ${deskId} will be unavailable for assignment.`} onClose={() => setSub(null)} onConfirm={() => { act((d, by) => repo.setMaintenance(d, by, deskId, true), 'Desk marked for maintenance.'); }} />}
      {sub === 'unmaint' && <ConfirmDialog title="Set desk available?" message={`Maintenance is complete and ${deskId} can be assigned again.`} confirmLabel="Set Available" onClose={() => setSub(null)} onConfirm={() => { act((d, by) => repo.setMaintenance(d, by, deskId, false), 'Desk is now available.'); }} />}
      {sub === 'cancelres' && info.reservation && <ConfirmDialog danger title="Cancel reservation?" message={`The reservation for ${info.reservation.name} will be cancelled.`} confirmLabel="Cancel Reservation" onClose={() => setSub(null)} onConfirm={() => { act((d, by) => repo.cancelReservation(d, by, info.reservation!.id), 'Reservation cancelled.'); }} />}
    </>
  );
}
