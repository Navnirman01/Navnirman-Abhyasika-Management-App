import { useState } from 'react';
import { IdCard } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Card, EmptyState, Field, Input, PageHeader, Select } from '../../components/ui';
import IdCardView from './IdCardView';
import { activeEnrollmentOf } from '../../services/demo/selectors';
import { useSearchParams } from 'react-router-dom';

export default function IdCardPage() {
  const { db } = useApp(); const [sp] = useSearchParams();
  const [q, setQ] = useState(''); const [sid, setSid] = useState(sp.get('student') ?? db.students.find(s => s.active && activeEnrollmentOf(db, s.id))?.id ?? '');
  const list = db.students.filter(s => s.active && (!q || (s.name + s.id + s.mobile).toLowerCase().includes(q.toLowerCase()))).slice(0, 60);
  const st = db.students.find(s => s.id === sid);
  return (
    <div>
      <PageHeader title="ID Card Generator" subtitle="Generate, print, download or share student identity cards" />
      <div className="grid lg:grid-cols-[360px_1fr] gap-4">
        <Card className="p-4 space-y-3 self-start">
          <Field label="Search student"><Input placeholder="Name, ID or mobile" value={q} onChange={e => setQ(e.target.value)} /></Field>
          <Field label={`Student (${list.length}${list.length === 60 ? '+' : ''})`}>
            <Select value={sid} onChange={e => setSid(e.target.value)}><option value="">— Select —</option>{list.map(s => <option key={s.id} value={s.id}>{s.name} · {s.id}</option>)}</Select>
          </Field>
          {st && <div className="flex items-center gap-3 p-3 rounded-xl bg-tint"><Avatar name={st.name} photo={st.photo} size={44} /><div className="text-sm"><div className="font-semibold">{st.name}</div><div className="text-xs text-mute">{st.id} · {activeEnrollmentOf(db, st.id)?.deskId ?? 'No desk'}</div></div></div>}
        </Card>
        <Card className="p-5 min-h-96">{st ? <IdCardView student={st} /> : <EmptyState icon={<IdCard size={22} />} title="Select a student" text="A live ID card preview will appear here." />}</Card>
      </div>
    </div>
  );
}
