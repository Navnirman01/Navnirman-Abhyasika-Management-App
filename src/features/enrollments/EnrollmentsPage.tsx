import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Plus, Printer, Search, Trash2 } from 'lucide-react';
import AdmissionDocsModal from './AdmissionDocsModal';
import { useApp } from '../../contexts/AppContext';
import * as repo from '../../services/demo/repository';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, PageHeader, Pager, Select, TableCard } from '../../components/ui';
import { enrollmentFin, staffName, studentById } from '../../services/demo/selectors';
import { CATEGORY_LABEL, fmtDate, inr, SLOT_NAME, todayStr, addDays, enrCategory } from '../../utils/format';

const PER = 15;
export default function EnrollmentsPage() {
  const { db, act, staff } = useApp(); const nav = useNavigate(); const [del, setDel] = useState<string | null>(null); const isAdmin = staff?.role === 'Super Admin';
  const [form, setForm] = useState<string | null>(null); const [q, setQ] = useState(''); const [st, setSt] = useState('active'); const [cat, setCat] = useState('all'); const [page, setPage] = useState(1);
  const rows = useMemo(() => db.enrollments.filter(e => {
    if (e.deleted) return false;
    const s = studentById(db, e.studentId); const t = q.trim().toLowerCase();
    if (t && !(e.id + e.deskId + (s?.name ?? '') + e.studentId).toLowerCase().includes(t)) return false;
    if (cat !== 'all' && e.category !== cat) return false;
    if (st === 'active' && !e.active) return false; if (st === 'ended' && e.active) return false;
    if (st === 'expiring' && !(e.active && e.validTill >= todayStr() && e.validTill <= addDays(todayStr(), 7))) return false;
    return true;
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [db, q, st, cat]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const cur = Math.min(page, pages);
  return (
    <div>
      <PageHeader title="Enrollments" subtitle={`${db.enrollments.filter(e => e.active && !e.deleted).length} active enrollments`} actions={<Link to="/admin/enrollments/new"><Button icon={<Plus size={16} />}>New Enrollment</Button></Link>} />
      <Card className="p-3 mb-4 grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="relative col-span-2"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input className="pl-9" placeholder="Search enrollment, student, desk" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} /></div>
        <Select value={st} onChange={e => { setSt(e.target.value); setPage(1); }}><option value="all">All</option><option value="active">Active</option><option value="expiring">Expiring in 7 days</option><option value="ended">Ended</option></Select>
        <Select value={cat} onChange={e => { setCat(e.target.value); setPage(1); }}><option value="all">All categories</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
      </Card>
      <TableCard>{rows.length === 0 ? <EmptyState icon={<ClipboardList size={22} />} title="No enrollments found" /> : (
        <table className="w-full"><thead><tr>{['Enrollment', 'Student', 'Desk', 'Slot', 'Start', 'Valid till', 'Fees', 'Pending', 'Status', 'Admission by', 'Form'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.slice((cur - 1) * PER, cur * PER).map(e => { const f = enrollmentFin(db, e.id); return (
            <tr key={e.id} className="tr cursor-pointer" onClick={() => nav(`/admin/students/${e.studentId}?tab=enrollments`)}><td className="td text-mute">{e.id}</td><td className="td font-medium">{studentById(db, e.studentId)?.name}</td><td className="td font-semibold">{e.deskId || 'No desk'} <span className="text-mute font-normal">· {enrCategory(e)}</span></td><td className="td">{SLOT_NAME[e.slot]}</td>
              <td className="td">{fmtDate(e.startDate)}</td><td className="td">{fmtDate(e.validTill)}</td><td className="td">{inr(e.totalFees)}</td><td className={`td ${f.pending ? 'text-bad font-semibold' : 'text-mute'}`}>{inr(f.pending)}</td>
              <td className="td"><Badge tone={e.active ? (e.validTill < todayStr() ? 'red' : 'green') : 'gray'}>{e.active ? (e.validTill < todayStr() ? 'Expired' : 'Active') : 'Ended'}</Badge></td><td className="td">{staffName(db, e.createdBy)}</td><td className="td"><Button size="sm" variant="secondary" icon={<Printer size={13} />} onClick={ev => { ev.stopPropagation(); setForm(e.id); }}>Form</Button>{isAdmin && <Button size="sm" variant="danger" className="ml-1" icon={<Trash2 size={13} />} onClick={ev => { ev.stopPropagation(); setDel(e.id); }}>Delete</Button>}</td></tr>); })}</tbody></table>)}
        <Pager page={cur} pages={pages} onPage={setPage} /></TableCard>
      {del && <ConfirmDialog title="Delete this enrollment?" confirmLabel="Yes, delete enrollment" danger onClose={() => setDel(null)} onConfirm={() => { act((d, by) => repo.deleteEnrollment(d, by, del), 'Enrollment deleted. Fee records are kept.'); setDel(null); }}
        message={<>Delete enrollment <b>{del}</b>? It disappears from the lists and its desk is freed. <b>All payments and receipts stay</b> in Payments, Receipts and Reports. This cannot be undone from the app.</>} />}
      {form && <AdmissionDocsModal enrollmentId={form} onClose={() => setForm(null)} />}
    </div>
  );
}
