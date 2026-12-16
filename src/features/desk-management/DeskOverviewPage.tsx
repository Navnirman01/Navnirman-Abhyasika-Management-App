import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Armchair, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Button, Card, PageHeader, StatCard, cx } from '../../components/ui';
import { categoryInfos, countDesks } from '../../services/demo/selectors';
import { CATEGORY_LABEL, CATEGORY_PREFIX } from '../../utils/format';
import { CATEGORIES } from '../../utils/desks';
import type { Category } from '../../types';
import { Legend, STATUS_META } from './parts';
import { SectionPlan, HALL_NAME } from './FloorPlan';
import DeskModal from './DeskModal';

const ACCENT = { general: 'from-[#3767C8] to-[#203C68]', mpsc: 'from-[#203C68] to-[#14284B]', girls: 'from-[#8A5CC8] to-[#3767C8]' };
const BLURB = { general: 'Section 1 · Seats 1–50', mpsc: 'Section 2 · Seats 51–84', girls: 'Section 3 · Seats 85–107' };

export default function DeskOverviewPage() {
  const { deskMap, db, branch } = useApp();
  const all = countDesks([...deskMap.values()]);
  const [open, setOpen] = useState<string | null>(null);
  const students = useMemo(() => new Map(db.students.map(s => [s.id, s])), [db.students]);
  const plan = (c: Category) => <SectionPlan category={c} infos={categoryInfos(deskMap, c)} students={students} onOpen={setOpen} />;
  return (
    <div>
      <PageHeader title="Desk Management" subtitle={`Capacity of ${db.settings.desks.general + db.settings.desks.mpsc + db.settings.desks.girls} desks across three categories`} />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <StatCard label="Total Desks" value={all.total} icon={<Armchair size={20} />} tone="navy" />
        <StatCard label="Occupied" value={all.occupied} icon={<Users size={20} />} tone="green" />
        <StatCard label="Available" value={all.available} icon={<Armchair size={20} />} tone="blue" />
        <StatCard label="Reserved" value={all.reserved} icon={<Armchair size={20} />} tone="orange" />
        <StatCard label="Maintenance" value={all.maintenance} icon={<Armchair size={20} />} tone="red" />
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {CATEGORIES.map(c => {
          const k = countDesks(categoryInfos(deskMap, c));
          return (
            <Card key={c} className="overflow-hidden flex flex-col">
              <div className={cx('bg-gradient-to-br text-white p-3.5 sm:p-5 relative overflow-hidden', ACCENT[c])}>
                <div className="hero-lines absolute inset-0 pointer-events-none" />
                <div className="relative flex items-start justify-between"><div><div className="text-[10px] tracking-[.25em] uppercase text-white/60">{(() => { const l = categoryInfos(deskMap, c); return l.length ? `${l[0].desk.id} – ${l[l.length - 1].desk.id}` : "—"; })()}</div><h2 className="text-xl sm:text-2xl font-display font-bold mt-0.5">{HALL_NAME[c]}</h2><p className="text-sm text-white/70 mt-1">{BLURB[c]}</p></div>
                  <div className="text-right"><div className="text-3xl sm:text-4xl font-display font-bold leading-none">{k.total}</div><div className="text-[11px] text-white/65">desks</div></div></div>
                <div className="relative mt-4 flex flex-wrap gap-[3px]" aria-label="Hall map">{categoryInfos(deskMap, c).map(i => <span key={i.desk.id} title={`${i.desk.id} · ${STATUS_META[i.status].label}`} className={cx('w-2.5 h-2.5 rounded-[3px]', STATUS_META[i.status].dot)} />)}</div>
              </div>
              <div className="p-3.5 sm:p-5 flex-1 flex flex-col">
                <div className="grid grid-cols-3 gap-2 text-center mb-3 sm:mb-4">
                  <div className="rounded-xl bg-ok/10 py-2"><div className="text-xl font-bold text-ok">{k.occupied}</div><div className="text-[11px] text-mute">Occupied</div></div>
                  <div className="rounded-xl bg-brand/10 py-2"><div className="text-xl font-bold text-brand">{k.available}</div><div className="text-[11px] text-mute">Available</div></div>
                  <div className="rounded-xl bg-warn/15 py-2"><div className="text-xl font-bold text-warn">{k.reserved}</div><div className="text-[11px] text-mute">Reserved</div></div>
                </div>
                <div className="flex justify-between text-xs mb-1"><span className="text-mute">Occupancy{k.maintenance ? ` · ${k.maintenance} under maintenance` : ''}</span><b>{k.pct}%</b></div>
                <div className="h-2.5 rounded-full bg-tint overflow-hidden"><div className="h-full bg-ok rounded-full transition-all" style={{ width: `${k.pct}%` }} /></div>
                <Link to={`/admin/desks/${c}`} className="mt-3 sm:mt-5"><Button size="sm" className="w-full" icon={<ArrowRight size={16} />}>View Desks</Button></Link>
              </div>
            </Card>
          );
        })}
      </div>
      {(() => { const n = db.enrollments.filter(e => e.active && !e.deskId).length; return (
        <Link to="/admin/desks/without-desk"><Card className="mt-4 p-4 flex items-center justify-between gap-3 hover:shadow-md transition border-l-4 border-l-warn">
          <div><div className="font-semibold">Without desk · {n} student{n === 1 ? '' : 's'} waiting</div><div className="text-sm text-mute">Admitted students who have no desk yet (₹500 / month). Give them a desk as soon as one is free.</div></div>
          <Button size="sm" icon={<ArrowRight size={16} />}>Open</Button></Card></Link>); })()}
      {branch.layout === 'plan107' && <Card className="p-3 sm:p-4 mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><div className="font-semibold">Hall Floor Plan <span className="text-mute font-normal text-sm">· all sections, seats 1–107</span></div><Legend /></div>
        <div className="grid lg:grid-cols-2 gap-3 items-start">
          <div className="space-y-3">{plan('mpsc')}{plan('girls')}</div>
          <div>{plan('general')}</div>
        </div>
      </Card>}
      {branch.layout !== "plan107" && <Card className="p-4 mt-6"><Legend /></Card>}
      {open && <DeskModal deskId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

