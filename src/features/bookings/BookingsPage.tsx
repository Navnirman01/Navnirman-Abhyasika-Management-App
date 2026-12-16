import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookmarkCheck, Plus } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Badge, Button, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Select, TableCard } from '../../components/ui';
import * as repo from '../../services/demo/repository';
import { addDays, CATEGORY_LABEL, fmtDate, todayStr } from '../../utils/format';
import { staffName } from '../../services/demo/selectors';

export default function BookingsPage() {
  const { db, deskMap, act } = useApp(); const nav = useNavigate();
  const [add, setAdd] = useState(false); const [cancel, setCancel] = useState<string | null>(null);
  const [f, setF] = useState({ deskId: '', name: '', mobile: '', until: addDays(todayStr(), 3), note: '' });
  const free = [...deskMap.values()].filter(i => i.status === 'available').sort((a, b) => a.desk.id.localeCompare(b.desk.id));
  const rows = [...db.reservations].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const status = (r: (typeof rows)[number]) => (r.status === 'active' && r.until < todayStr() ? (r.deskId ? 'expired' : 'overdue') : r.status);
  return (
    <div>
      <PageHeader title="Enquiries & Bookings" subtitle="Save details of someone who will take admission later. Optionally hold a desk for them" actions={<Button icon={<Plus size={16} />} onClick={() => setAdd(true)}>New Enquiry</Button>} />
      <TableCard>{rows.length === 0 ? <EmptyState icon={<BookmarkCheck size={22} />} title="No enquiries yet" /> : (
        <table className="w-full"><thead><tr>{['Ref', 'Desk', 'Name', 'Mobile', 'Expected / held until', 'Status', 'Added by', 'Note', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => { const s = status(r); return (
            <tr key={r.id} className="tr"><td className="td text-mute">{r.id}</td><td className="td font-semibold">{r.deskId ? <>{r.deskId} <span className="text-mute font-normal">· {CATEGORY_LABEL[db.desks.find(d => d.id === r.deskId)?.category ?? 'general']}</span></> : <span className="text-mute font-normal">No desk held</span>}</td><td className="td">{r.name}</td><td className="td">{r.mobile}</td><td className="td">{fmtDate(r.until)}</td>
              <td className="td"><Badge tone={s === 'active' ? 'orange' : s === 'overdue' ? 'red' : s === 'converted' ? 'green' : 'gray'}>{s[0].toUpperCase() + s.slice(1)}</Badge></td><td className="td">{staffName(db, r.createdBy)}</td><td className="td text-mute max-w-48 truncate">{r.note || '—'}</td>
              <td className="td">{s === 'active' && <div className="flex gap-2"><Button size="sm" onClick={() => nav(`/admin/enrollments/new?${r.deskId ? `desk=${r.deskId}&` : ''}reservation=${r.id}&name=${encodeURIComponent(r.name)}&mobile=${r.mobile}`)}>Enroll</Button><Button size="sm" variant="secondary" onClick={() => setCancel(r.id)}>Cancel</Button></div>}</td></tr>); })}</tbody></table>)}</TableCard>
      {add && (
        <Modal title="New Enquiry" size="sm" onClose={() => setAdd(false)} footer={<><Button variant="secondary" onClick={() => setAdd(false)}>Cancel</Button><Button onClick={() => { if (act((d, by) => repo.reserveDesk(d, by, f), f.deskId ? 'Desk reserved.' : 'Enquiry saved.')) { setAdd(false); setF({ deskId: '', name: '', mobile: '', until: addDays(todayStr(), 3), note: '' }); }; }}>{f.deskId ? 'Save & hold desk' : 'Save enquiry'}</Button></>}>
          <div className="space-y-3">
            <Field label="Desk (optional)" hint="Leave empty to only save the details. Select a desk to hold it."><Select value={f.deskId} onChange={e => setF({ ...f, deskId: e.target.value })}><option value="">— No desk, only save details —</option>{free.map(i => <option key={i.desk.id} value={i.desk.id}>{i.desk.id} · {CATEGORY_LABEL[i.desk.category]}</option>)}</Select></Field>
            <Field label="Name"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Mobile"><Input inputMode="numeric" maxLength={10} value={f.mobile} onChange={e => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label={f.deskId ? 'Hold desk until' : 'Expected admission date'}><Input type="date" min={todayStr()} value={f.until} onChange={e => setF({ ...f, until: e.target.value })} /></Field>
            <Field label="Note (shift, seat preference, etc.)"><Input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></Field>
          </div>
        </Modal>)}
      {cancel && <ConfirmDialog danger title="Remove this entry?" message="If a desk was held it becomes available again." confirmLabel="Remove" onClose={() => setCancel(null)} onConfirm={() => act((d, by) => repo.cancelReservation(d, by, cancel), 'Entry removed.')} />}
    </div>
  );
}
