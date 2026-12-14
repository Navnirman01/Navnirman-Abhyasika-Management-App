import { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Card, EmptyState, Input, PageHeader, Pager, Select, TableCard } from '../../components/ui';
import { fmtDateTime } from '../../utils/format';
import { staffName, studentById } from '../../services/demo/selectors';
import { Link } from 'react-router-dom';

const PER = 20;
export default function ActivityPage() {
  const { db } = useApp(); const [q, setQ] = useState(''); const [staff, setStaff] = useState('all'); const [page, setPage] = useState(1);
  const rows = useMemo(() => db.logs.filter(l => (staff === 'all' || l.staffId === staff) && (!q || (l.action + l.desc + (studentById(db, l.studentId ?? '')?.name ?? '')).toLowerCase().includes(q.toLowerCase()))), [db, q, staff]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const cur = Math.min(page, pages);
  return (
    <div>
      <PageHeader title="Activity Logs" subtitle="Every change is attributed to the staff member who made it" />
      <Card className="p-3 mb-4 grid sm:grid-cols-3 gap-2"><div className="sm:col-span-2"><Input placeholder="Search action, student or description" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} /></div>
        <Select value={staff} onChange={e => { setStaff(e.target.value); setPage(1); }}><option value="all">All staff</option>{db.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Card>
      <TableCard>{rows.length === 0 ? <EmptyState icon={<Activity size={22} />} title="No activity" /> : (
        <table className="w-full"><thead><tr>{['Date & time', 'Staff', 'Action', 'Student', 'Description'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.slice((cur - 1) * PER, cur * PER).map(l => { const s = studentById(db, l.studentId ?? ''); return (
            <tr key={l.id} className="tr"><td className="td">{fmtDateTime(l.at)}</td><td className="td"><div className="flex items-center gap-2"><Avatar name={staffName(db, l.staffId)} size={24} />{staffName(db, l.staffId)}</div></td><td className="td font-medium">{l.action}</td>
              <td className="td">{s ? <Link className="text-brand" to={`/admin/students/${s.id}`}>{s.name}</Link> : '—'}</td><td className="td whitespace-normal min-w-64">{l.desc}</td></tr>); })}</tbody></table>)}
        <Pager page={cur} pages={pages} onPage={setPage} /></TableCard>
    </div>
  );
}
