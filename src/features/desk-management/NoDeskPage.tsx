import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, UserCheck, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, StatCard, cx } from '../../components/ui';
import { enrollmentFin } from '../../services/demo/selectors';
import * as repo from '../../services/demo/repository';
import { CATEGORY_LABEL, fmtDate, inr, todayStr } from '../../utils/format';
import { CATEGORIES } from '../../utils/desks';
import { NO_DESK_FEE, monthlyFee, moveDifference, isPremiumDesk } from '../../utils/fees';
import type { Category, Enrollment, Student } from '../../types';

function AssignDeskModal({ en, st, onClose }: { en: Enrollment; st: Student; onClose: () => void }) {
  const { deskMap, act } = useApp();
  const cats = CATEGORIES.filter(c => c !== 'girls' || st.gender === 'F');
  const [cat, setCat] = useState<Category>(st.gender === 'F' ? 'girls' : 'general'); const [deskId, setDeskId] = useState('');
  const free = useMemo(() => [...deskMap.values()].filter(i => i.desk.category === cat && i.status === 'available').sort((a, b) => a.desk.number - b.desk.number), [deskMap, cat]);
  const fee = deskId ? monthlyFee(deskId) : 0;
  const from = todayStr() > en.startDate ? todayStr() : en.startDate;
  const diff = deskId ? moveDifference(NO_DESK_FEE, fee || NO_DESK_FEE, from, en.validTill) : 0;
  const submit = () => { if (act((d, by) => repo.moveToDesk(d, by, en.id, deskId), `Desk ${deskId} assigned to ${st.name}.`)) onClose(); };
  return (
    <Modal title={`Assign a desk to ${st.name}`} size="sm" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!deskId} icon={<UserCheck size={16} />} onClick={submit}>Assign desk</Button></>}>
      <div className="space-y-3">
        <Field label="Desk category"><Select value={cat} onChange={e => { setCat(e.target.value as Category); setDeskId(''); }}>{cats.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select></Field>
        <Field label={`Desk (${free.length} available)`}><Select value={deskId} onChange={e => setDeskId(e.target.value)}><option value="">— Select desk —</option>{free.map(i => <option key={i.desk.id} value={i.desk.id}>{i.desk.id} · {inr(monthlyFee(i.desk.id))} / month{isPremiumDesk(i.desk.id) ? ' · Premium' : ''}</option>)}</Select></Field>
        {deskId && <div className="rounded-xl bg-tint p-3 text-sm space-y-1">
          <div>Monthly fee changes from <b>{inr(NO_DESK_FEE)}</b> to <b>{inr(fee)}</b> from the next month.</div>
          <div>For the current period (till {fmtDate(en.validTill)}) the fee changes by <b className={diff > 0 ? 'text-bad' : 'text-ok'}>{diff >= 0 ? '+' : '−'}{inr(Math.abs(diff))}</b>: new total {inr(Math.max(0, en.totalFees + diff))}.</div>
        </div>}
      </div>
    </Modal>
  );
}

export default function NoDeskPage() {
  const { db } = useApp(); const nav = useNavigate();
  const [q, setQ] = useState(''); const [g, setG] = useState<'all' | 'M' | 'F'>('all'); const [pick, setPick] = useState<string | null>(null);
  const rows = useMemo(() => db.enrollments.filter(e => e.active && !e.deskId).map(e => ({ e, s: db.students.find(s => s.id === e.studentId)!, fin: enrollmentFin(db, e.id) })).filter(r => r.s)
    .filter(r => (g === 'all' || r.s.gender === g) && (!q.trim() || (r.s.name + r.s.mobile + r.s.id).toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => a.e.startDate.localeCompare(b.e.startDate)), [db, q, g]);
  const boys = db.enrollments.filter(e => e.active && !e.deskId && db.students.find(s => s.id === e.studentId)?.gender === 'M').length;
  const girls = db.enrollments.filter(e => e.active && !e.deskId && db.students.find(s => s.id === e.studentId)?.gender === 'F').length;
  const picked = pick ? rows.find(r => r.e.id === pick) : undefined;
  return (
    <div>
      <Link to="/admin/desks" className="inline-flex items-center gap-1 text-sm text-brand mb-3"><ArrowLeft size={14} />Desk Management</Link>
      <PageHeader title="Without desk" subtitle={`Admitted students waiting for a desk · ${inr(NO_DESK_FEE)} / month until a desk is assigned`} />
      <div className="grid grid-cols-3 gap-3 mb-4">
        <StatCard label="Waiting" value={boys + girls} icon={<Users size={20} />} tone="orange" /><StatCard label="Boys" value={boys} icon={<Users size={20} />} tone="blue" /><StatCard label="Girls" value={girls} icon={<Users size={20} />} tone="navy" />
      </div>
      <Card className="p-3 mb-3 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input className="pl-9" placeholder="Search name or mobile" value={q} onChange={e => setQ(e.target.value)} /></div>
        <div className="flex gap-1">{([['all', 'All'], ['M', 'Boys'], ['F', 'Girls']] as const).map(([k, l]) => <button key={k} onClick={() => setG(k)} className={cx('px-3 h-10 rounded-lg text-sm font-medium border', g === k ? 'bg-navy text-white border-navy' : 'bg-card border-line text-mute')}>{l}</button>)}</div>
      </Card>
      <Card className="overflow-hidden">
        {rows.length === 0 ? <EmptyState title="Nobody is waiting for a desk" text="Students you admit with 'No desk yet' appear here, and move out as soon as you give them a desk." /> : (
          <div className="overflow-x-auto"><table className="w-full rtable">
            <thead><tr>{['#', 'Student', 'Mobile', 'Admitted', 'Valid till', 'Fee', 'Paid', 'Pending', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{rows.map(({ e, s, fin }, i) => (
              <tr key={e.id} className="tr cursor-pointer" onClick={() => nav(`/admin/students/${s.id}`)}>
                <td className="td text-mute" data-label="#">{i + 1}</td>
                <td className="td font-medium" data-label="Student">{s.name} <Badge tone={s.gender === 'F' ? 'orange' : 'blue'}>{s.gender === 'F' ? 'Girl' : 'Boy'}</Badge></td>
                <td className="td" data-label="Mobile">{s.mobile}</td><td className="td" data-label="Admitted">{fmtDate(e.startDate)}</td><td className="td" data-label="Valid till">{fmtDate(e.validTill)}</td>
                <td className="td" data-label="Fee">{inr(e.totalFees)}</td><td className="td text-ok" data-label="Paid">{inr(fin.paid)}</td><td className="td text-bad" data-label="Pending">{inr(fin.pending)}</td>
                <td className="td" onClick={ev => ev.stopPropagation()}><Button size="sm" onClick={() => setPick(e.id)}>Assign desk</Button></td>
              </tr>))}</tbody>
          </table></div>)}
      </Card>
      {picked && <AssignDeskModal en={picked.e} st={picked.s} onClose={() => setPick(null)} />}
    </div>
  );
}
