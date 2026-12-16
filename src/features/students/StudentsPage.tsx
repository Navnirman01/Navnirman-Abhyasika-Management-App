import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Plus, Search, Users } from 'lucide-react';
import StudentImportModal from './StudentImportModal';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Badge, Button, Card, EmptyState, Input, PageHeader, Pager, Select, TableCard } from '../../components/ui';
import { activeEnrollmentOf, studentFin } from '../../services/demo/selectors';
import { CATEGORY_LABEL, fmtDate, inr, enrCategory } from '../../utils/format';
import StudentFormModal from './StudentFormModal';

const PER = 15;
export default function StudentsPage() {
  const { db } = useApp(); const nav = useNavigate(); const [sp] = useSearchParams();
  const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [status, setStatus] = useState('all'); const [pay, setPay] = useState('all');
  const [imp, setImp] = useState(false);
  const [page, setPage] = useState(1); const [add, setAdd] = useState(sp.get("add") === "1");
  const rows = useMemo(() => db.students.filter(s => !s.deleted).map(s => ({ s, e: activeEnrollmentOf(db, s.id), f: studentFin(db, s.id) })).filter(({ s, e, f }) => {
    const t = q.trim().toLowerCase();
    if (t && !(s.name + s.id + s.mobile + s.email + (e?.deskId ?? '') + (e && !e.deskId ? ' no desk waiting' : '')).toLowerCase().includes(t)) return false;
    if (cat !== 'all' && (!e?.deskId || e.category !== cat)) return false;
    if (status === 'active' && !(s.active && e?.deskId)) return false;
    if (status === 'inactive' && s.active) return false;
    if (status === 'nodesk' && (e?.deskId || !s.active)) return false;
    if (status === 'imported' && !(s.imported && !e && s.active)) return false;
    if (status === 'cancelled' && s.active) return false;
    if (pay !== 'all' && f.status !== pay) return false;
    return true;
  }), [db, q, cat, status, pay]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const cur = Math.min(page, pages);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  return (
    <div>
      <PageHeader title="Students" subtitle={`${db.students.filter(s => s.active).length} active of ${db.students.filter(s => !s.deleted).length} registered students`} actions={<div className="flex gap-2"><Button variant="secondary" icon={<FileSpreadsheet size={16} />} onClick={() => setImp(true)}>Import Excel</Button><Button icon={<Plus size={16} />} onClick={() => setAdd(true)}>Add Student</Button></div>} />
      <Card className="p-3 mb-4 grid grid-cols-2 lg:grid-cols-5 gap-2">
        <div className="relative col-span-2"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input className="pl-9" placeholder="Search name, ID, mobile, email, desk" value={q} onChange={e => reset(setQ)(e.target.value)} /></div>
        <Select value={cat} onChange={e => reset(setCat)(e.target.value)}><option value="all">All categories</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select value={status} onChange={e => reset(setStatus)(e.target.value)}><option value="all">All status</option><option value="active">Active (has desk)</option><option value="nodesk">Waiting for a desk</option><option value="cancelled">Cancelled admissions</option></Select>
        <Select className="col-span-2 lg:col-span-1" value={pay} onChange={e => reset(setPay)(e.target.value)}><option value="all">All payments</option><option>Paid</option><option>Partially Paid</option><option>Pending</option></Select>
      </Card>
      <TableCard>
        {rows.length === 0 ? <EmptyState icon={<Users size={22} />} title="No students found" text="Try changing the search or filters." /> : (
          <table className="w-full">
            <thead><tr>{['Student', 'ID', 'Mobile', 'Email', 'Category', 'Desk', 'Enrolled', 'Plan', 'Total', 'Paid', 'Pending', 'Status'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {rows.slice((cur - 1) * PER, cur * PER).map(({ s, e, f }) => (
                <tr key={s.id} className="tr cursor-pointer" onClick={() => nav(`/admin/students/${s.id}`)}>
                  <td className="td"><div className="flex items-center gap-3"><Avatar name={s.name} photo={s.photo} size={34} /><Link to={`/admin/students/${s.id}`} className="font-medium hover:text-brand" onClick={ev => ev.stopPropagation()}>{s.name}</Link></div></td>
                  <td className="td text-mute">{s.id}</td><td className="td">{s.mobile}</td><td className="td text-mute max-w-44 truncate">{s.email || '—'}</td>
                  <td className="td">{e ? enrCategory(e) : '—'}</td><td className="td font-semibold">{e ? e.deskId || 'No desk' : '—'}</td>
                  <td className="td">{fmtDate(e?.startDate ?? s.createdAt)}</td>
                  <td className="td">{e ? db.settings.plans.find(p => p.id === e.planId)?.name : '—'}</td>
                  <td className="td">{inr(f.total)}</td><td className="td text-ok">{inr(f.paid)}</td><td className={`td ${f.pending ? 'text-bad font-semibold' : 'text-mute'}`}>{inr(f.pending)}</td>
                  <td className="td"><Badge tone={s.active ? (e?.deskId ? 'green' : 'orange') : 'red'}>{s.active ? (e?.deskId ? 'Active' : 'No desk') : 'Cancelled'}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={cur} pages={pages} onPage={setPage} />
      </TableCard>
      {imp && <StudentImportModal onClose={() => setImp(false)} />}
      {add && <StudentFormModal onClose={() => setAdd(false)} onSaved={s => nav(`/admin/students/${s.id}`)} />}
    </div>
  );
}

