import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Armchair, BookmarkCheck, CalendarPlus, FileBarChart, IdCard, IndianRupee, UserPlus, Users, Wallet, ClipboardList, Clock, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend as RLegend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Badge, Card, StatCard, cx } from '../../components/ui';
import { categoryInfos, countDesks, creditName, enrollmentFin, staffName, studentById } from '../../services/demo/selectors';
import { monthsAgo, CATEGORY_LABEL, fmtDate, inr, monthKey, monthLabel, todayStr } from '../../utils/format';
import { CATEGORIES } from '../../utils/desks';
import { Legend, STATUS_META, SLOT_SHORT } from '../desk-management/parts';
import { SectionPlan } from '../desk-management/FloorPlan';
import DeskModal from '../desk-management/DeskModal';
import type { Category } from '../../types';
import InstallPrompt from '../../components/InstallPrompt';

const lastMonths = (n: number) => Array.from({ length: n }, (_, i) => monthKey(monthsAgo(todayStr(), n - 1 - i)));
const tick = { fontSize: 11, fill: 'rgb(var(--mute))' };
const ttip = { contentStyle: { background: 'rgb(var(--card))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 } };

export default function DashboardPage() {
  const { db, deskMap, staff, branch } = useApp(); const nav = useNavigate();
  const [cat, setCat] = useState<'all' | Category>(branch.layout === 'plan107' ? 'general' : 'all'); const [open, setOpen] = useState<string | null>(null);
  const all = countDesks([...deskMap.values()]);
  const collected = db.payments.reduce((a, p) => a + p.amount, 0);
  const pending = db.enrollments.filter(e => !e.deleted).reduce((a, e) => a + enrollmentFin(db, e.id).pending, 0);
  const today = todayStr();
  const todays = db.enrollments.filter(e => !e.deleted && e.createdAt.slice(0, 10) === today).length;
  const months = lastMonths(6);
  const monthly = months.map(m => ({ m: monthLabel(m), v: db.payments.filter(p => monthKey(p.date) === m).reduce((a, p) => a + p.amount, 0) / 100 }));
  const adm = months.map(m => ({ m: monthLabel(m), v: db.enrollments.filter(e => !e.deleted && monthKey(e.startDate) === m).length }));
  const occ = CATEGORIES.map(c => { const k = countDesks(categoryInfos(deskMap, c)); return { c: CATEGORY_LABEL[c], Occupied: k.occupied, Available: k.available, Reserved: k.reserved, Maintenance: k.maintenance }; });
  const pay = useMemo(() => { const m = { Paid: 0, 'Partially Paid': 0, Pending: 0 }; db.enrollments.filter(e => e.active).forEach(e => { m[enrollmentFin(db, e.id).status]++; }); return Object.entries(m).map(([name, value]) => ({ name, value })); }, [db]);
  const plan = branch.layout === 'plan107' && cat !== 'all';
  const students = useMemo(() => new Map(db.students.map(s => [s.id, s])), [db.students]);
  const recentAdm = db.enrollments.filter(e => !e.deleted).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const recentPay = [...db.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const list = [...deskMap.values()].filter(i => cat === 'all' || i.desk.category === cat).sort((a, b) => CATEGORIES.indexOf(a.desk.category) - CATEGORIES.indexOf(b.desk.category) || a.desk.number - b.desk.number);
  const QA = [
    { l: 'Add Student', i: UserPlus, to: '/admin/students?add=1' }, { l: 'New Enrollment', i: ClipboardList, to: '/admin/enrollments/new' }, { l: 'Manage Desks', i: Armchair, to: '/admin/desks' },
    { l: 'Record Payment', i: Wallet, to: '/admin/payments' }, { l: 'Generate ID Card', i: IdCard, to: '/admin/id-cards' }, { l: 'View Reports', i: FileBarChart, to: '/admin/reports' },
  ];
  return (
    <div className="space-y-5">
      <InstallPrompt dismissible />
      <section className="hero-bg relative overflow-hidden rounded-2xl text-white p-4 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-6">
        <div className="hero-lines absolute inset-0 pointer-events-none" />
        <div className="relative min-w-0">
          <div className="text-[10px] sm:text-[11px] tracking-[.2em] sm:tracking-[.25em] uppercase text-warn">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <h1 className="font-mrd text-[26px] leading-tight sm:text-4xl mt-1.5 sm:mt-2 break-words">नमस्कार, {staff?.name.split(' ')[0]}</h1>
          <p className="hidden sm:block font-display italic text-white/75 mt-1">{db.settings.institution.tagline} — here is today's picture of {db.settings.institution.nameMr}.</p>
          <div className="flex gap-2 mt-3.5 sm:mt-5">
            <Link to="/admin/enrollments/new" className="inline-flex flex-1 sm:flex-none justify-center items-center gap-2 h-10 px-3 sm:px-4 rounded-lg bg-warn text-navy font-semibold text-[13px] sm:text-sm hover:brightness-105"><ClipboardList size={16} />New enrollment</Link>
            <Link to="/admin/payments" className="inline-flex flex-1 sm:flex-none justify-center items-center gap-2 h-10 px-3 sm:px-4 rounded-lg bg-white/12 text-white font-medium text-[13px] sm:text-sm hover:bg-white/20"><Wallet size={16} />Record payment</Link>
          </div>
        </div>
        <div className="relative flex items-center gap-4 sm:gap-5 pt-3.5 sm:pt-0 border-t border-white/10 sm:border-0">
          <svg className="w-[76px] h-[76px] sm:w-[120px] sm:h-[120px] shrink-0" viewBox="0 0 120 120" aria-label={`${all.pct}% desks occupied`}><circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="12" /><circle cx="60" cy="60" r="50" fill="none" stroke="#E99A32" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(all.pct / 100) * 314} 314`} transform="rotate(-90 60 60)" /><text x="60" y="60" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="700" fontFamily="Playfair Display, serif">{all.pct}%</text><text x="60" y="80" textAnchor="middle" fill="rgba(255,255,255,.7)" fontSize="10">occupied</text></svg>
          <div className="flex-1 grid grid-cols-3 gap-2 sm:block sm:space-y-1.5 text-sm">{([[all.available, "desks free"], [all.reserved, "reserved"], [todays, "admitted today"]] as const).map(([n, l]) => <div key={l} className="min-w-0"><b className="font-display text-xl sm:text-xl block sm:inline">{n}</b> <span className="text-white/70 text-[11px] sm:text-sm block sm:inline leading-tight">{l}</span></div>)}</div>
        </div>
      </section>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <StatCard label="Total Desks" value={all.total} icon={<Armchair size={20} />} tone="navy" />
        <StatCard label="Occupied Desks" value={all.occupied} sub={`${all.pct}% occupancy`} icon={<Armchair size={20} />} tone="green" />
        <StatCard label="Available Desks" value={all.available} icon={<Armchair size={20} />} tone="blue" />
        <StatCard label="Reserved Desks" value={all.reserved} icon={<BookmarkCheck size={20} />} tone="orange" />
        <StatCard label="Active Students" value={db.students.filter(s => s.active).length} icon={<Users size={20} />} tone="blue" />
        <StatCard label="Total Admissions" value={db.enrollments.filter(e => !e.deleted).length} icon={<ClipboardList size={20} />} tone="navy" />
        <StatCard label="Fees Collected" value={inr(collected)} icon={<IndianRupee size={20} />} tone="green" />
        <StatCard label="Pending Fees" value={inr(pending)} icon={<Clock size={20} />} tone="red" />
        <StatCard label="Today's Admissions" value={todays} icon={<CalendarPlus size={20} />} tone="orange" />
        <StatCard label="Maintenance" value={all.maintenance} icon={<Armchair size={20} />} tone="red" />
      </div>

      <Card className="p-4"><div className="font-semibold mb-3">Quick Actions</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">{QA.map(q => (
          <button key={q.l} onClick={() => nav(q.to)} className="flex flex-col items-center gap-2 p-3 rounded-xl bg-tint hover:bg-brand hover:text-white text-brand transition group"><q.i size={22} /><span className="text-xs font-semibold text-ink group-hover:text-white text-center">{q.l}</span></button>))}</div></Card>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><div className="font-semibold">Desk Overview</div>
          <div className="flex gap-1.5">{((plan ? CATEGORIES : ['all', ...CATEGORIES]) as readonly ('all' | Category)[]).map(c => <button key={c} onClick={() => setCat(c)} className={cx('px-3 h-7 rounded-full text-xs font-semibold border', cat === c ? 'bg-navy text-white border-navy' : 'border-line text-mute hover:bg-tint')}>{c === 'all' ? `All ${deskMap.size}` : `${CATEGORY_LABEL[c]} ${categoryInfos(deskMap, c).length}`}</button>)}</div></div>
        {plan ? <div className="max-w-[760px] mx-auto"><SectionPlan category={cat as Category} infos={categoryInfos(deskMap, cat as Category)} students={students} onOpen={setOpen} /></div> : <div className="grid grid-cols-4 min-[420px]:grid-cols-5 sm:grid-cols-8 md:grid-cols-10 xl:grid-cols-[repeat(16,minmax(0,1fr))] gap-1.5 max-h-[22rem] overflow-y-auto pr-1">
          {list.map(i => { const s = i.enrollments[0] ? studentById(db, i.enrollments[0].studentId) : undefined; const m = STATUS_META[i.status]; return (
            <button key={i.desk.id} onClick={() => setOpen(i.desk.id)} title={`${i.desk.id} · ${CATEGORY_LABEL[i.desk.category]} · ${m.label}${s ? ` · ${s.name} · ${SLOT_SHORT[i.enrollments[0].slot]}` : ''}`}
              className={cx('rounded-lg border-2 py-1.5 px-1 text-center transition hover:shadow-md', m.tile)}>
              <div className="text-[13px] font-bold leading-tight">{i.desk.id}</div>
              <div className="text-[10px] text-mute truncate">{s ? s.name.split(' ')[0] : i.reservation ? i.reservation.name.split(' ')[0] : m.label}</div></button>); })}
        </div>}<div className="mt-3"><Legend /></div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-4"><div className="font-semibold mb-3 flex items-center gap-2"><TrendingUp size={16} className="text-brand" />Monthly Collection</div>
          <div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="m" tick={tick} /><YAxis tick={tick} width={48} /><Tooltip {...ttip} formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`} /><Bar dataKey="v" name="Collected" fill="#3767C8" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card className="p-4"><div className="font-semibold mb-3">Admissions</div>
          <div className="h-56"><ResponsiveContainer width="100%" height="100%"><LineChart data={adm}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="m" tick={tick} /><YAxis tick={tick} allowDecimals={false} width={32} /><Tooltip {...ttip} /><Line type="monotone" dataKey="v" name="Admissions" stroke="#159B68" strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div></Card>
        <Card className="p-4"><div className="font-semibold mb-3">Desk Occupancy by Category</div>
          <div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={occ}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="c" tick={tick} /><YAxis tick={tick} width={32} /><Tooltip {...ttip} /><RLegend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Occupied" stackId="a" fill="#159B68" /><Bar dataKey="Available" stackId="a" fill="#3767C8" /><Bar dataKey="Reserved" stackId="a" fill="#E99A32" /><Bar dataKey="Maintenance" stackId="a" fill="#D94C4C" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card className="p-4"><div className="font-semibold mb-3">Payment Status (active enrollments)</div>
          <div className="h-56"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pay} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>{pay.map((p, i) => <Cell key={p.name} fill={['#159B68', '#E99A32', '#D94C4C'][i]} />)}</Pie><Tooltip {...ttip} /><RLegend iconType="circle" wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer></div></Card>
      </div>

      <div className="grid xl:grid-cols-2 gap-4">
        <Card className="overflow-hidden"><div className="px-4 py-3 font-semibold flex justify-between"><span>Recent Admissions</span><Link to="/admin/enrollments" className="text-xs text-brand font-medium">View all</Link></div>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Student', 'Desk', 'Date', 'Plan', 'Fees', 'Created by'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{recentAdm.map(e => { const s = students.get(e.studentId); return (<tr key={e.id} className="tr"><td className="td"><Link to={`/admin/students/${e.studentId}`} className="flex items-center gap-2"><Avatar name={s?.name ?? ''} photo={s?.photo} size={28} /><span><span className="font-medium block leading-tight">{s?.name}</span><span className="text-[11px] text-mute">{e.studentId}</span></span></Link></td><td className="td font-semibold">{e.deskId || 'No desk'}</td><td className="td">{fmtDate(e.startDate)}</td><td className="td">{db.settings.plans.find(p => p.id === e.planId)?.name}</td><td className="td">{inr(e.totalFees)}</td><td className="td">{creditName(db, e.createdBy, e.imported)}</td></tr>); })}</tbody></table></div></Card>
        <Card className="overflow-hidden"><div className="px-4 py-3 font-semibold flex justify-between"><span>Recent Payments</span><Link to="/admin/receipts" className="text-xs text-brand font-medium">View all</Link></div>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Receipt', 'Student', 'Amount', 'Date', 'Method', 'Collected by'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{recentPay.map(p => <tr key={p.id} className="tr"><td className="td font-medium">{p.receiptNo}</td><td className="td">{students.get(p.studentId)?.name}</td><td className="td font-semibold text-ok">{inr(p.amount)}</td><td className="td">{fmtDate(p.date)}</td><td className="td"><Badge tone="blue">{p.method}</Badge></td><td className="td">{staffName(db, p.collectedBy)}</td></tr>)}</tbody></table></div></Card>
      </div>
      {open && <DeskModal deskId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

