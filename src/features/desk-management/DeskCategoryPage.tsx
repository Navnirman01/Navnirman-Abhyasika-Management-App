import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Armchair, ArrowLeft, Search } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Card, PageHeader, Select, Input, StatCard, cx } from '../../components/ui';
import { categoryInfos, countDesks } from '../../services/demo/selectors';
import { CATEGORY_LABEL } from '../../utils/format';
import { CATEGORIES } from '../../utils/desks';
import type { Category, DeskStatus } from '../../types';
import { SectionPlan, HALL_NAME } from './FloorPlan';
import { DeskTile } from './DeskTile';
import DeskModal from './DeskModal';
import { Legend, STATUS_META } from './parts';

const FILTERS: ('all' | DeskStatus)[] = ['all', 'available', 'occupied', 'reserved', 'maintenance'];

export default function DeskCategoryPage() {
  const { cat } = useParams();
  const { db, deskMap, branch } = useApp();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [status, setStatus] = useState<'all' | DeskStatus>('all');
  const [q, setQ] = useState(sp.get('q') ?? '');
  const [open, setOpen] = useState<string | null>(null);
  const category = cat as Category;
  const valid = CATEGORIES.includes(category);
  const infos = useMemo(() => (valid ? categoryInfos(deskMap, category) : []), [deskMap, category, valid]);
  const students = useMemo(() => new Map(db.students.map(s => [s.id, s])), [db.students]);
  if (!valid) return <Navigate to="/admin/desks" replace />;

  const counts = countDesks(infos);
  const term = q.trim().toLowerCase();
  const matches = (i: (typeof infos)[number]) => {
    if (status !== 'all' && i.status !== status) return false;
    if (!term) return true;
    if (i.desk.id.toLowerCase().includes(term)) return true;
    return i.enrollments.some(e => students.get(e.studentId)?.name.toLowerCase().includes(term)) || !!i.reservation?.name.toLowerCase().includes(term);
  };
  const shown = infos.filter(matches);

  return (
    <div>
      <PageHeader title={`${HALL_NAME[category]} · Desks`} subtitle={<Link to="/admin/desks" className="inline-flex items-center gap-1 text-brand"><ArrowLeft size={14} />All categories</Link>} />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
        <StatCard label="Total Desks" value={counts.total} icon={<Armchair size={20} />} tone="navy" />
        <StatCard label="Occupied" value={counts.occupied} icon={<Armchair size={20} />} tone="green" />
        <StatCard label="Available" value={counts.available} icon={<Armchair size={20} />} tone="blue" />
        <StatCard label="Reserved" value={counts.reserved} icon={<Armchair size={20} />} tone="orange" />
        <StatCard label="Maintenance" value={counts.maintenance} icon={<Armchair size={20} />} tone="red" />
        <StatCard label="Occupancy" value={`${counts.pct}%`} icon={<Armchair size={20} />} tone="navy" />
      </div>

      <Card className="p-4 mb-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setStatus(f)} className={cx('px-3 h-8 rounded-full text-xs font-semibold border transition', status === f ? 'bg-navy text-white border-navy' : 'bg-card text-mute border-line hover:bg-tint')}>
              {f === 'all' ? `All (${counts.total})` : `${STATUS_META[f].label} (${counts[f]})`}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
          <div className="relative col-span-2"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input className="pl-9" placeholder="Search desk number or student name" value={q} onChange={e => setQ(e.target.value)} /></div>
          <Select value={category} onChange={e => nav(`/admin/desks/${e.target.value}`)} aria-label="Category">{CATEGORIES.map(c => <option key={c} value={c}>{HALL_NAME[c]}</option>)}</Select>
        </div>
        <Legend />
      </Card>

      {shown.length === 0 && <div className="mb-3 text-center text-sm text-mute">No desks match the current filters.</div>}
      {branch.layout === "plan107"
        ? <div className="max-w-[760px] mx-auto"><SectionPlan category={category} infos={infos} students={students} onOpen={setOpen} match={matches} /></div>
        : <div className="grid grid-cols-2 min-[480px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-2.5 sm:gap-3">{shown.map(i => <DeskTile key={i.desk.id} info={i} students={students} onClick={() => setOpen(i.desk.id)} />)}</div>}
      {open && <DeskModal deskId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
