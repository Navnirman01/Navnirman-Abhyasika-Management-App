import { useMemo, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Button, Card, EmptyState, Field, Input, PageHeader, Select } from '../../components/ui';
import { buildReport, REPORTS, type Filters, type ReportId } from './builders';
import { downloadCSV } from '../../utils/csv';
import { tablePdf } from '../../utils/pdf';
import { CATEGORY_LABEL } from '../../utils/format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export default function ReportsPage() {
  const { db, deskMap } = useApp();
  const [id, setId] = useState<ReportId>('payment');
  const [f, setF] = useState<Filters>({ year: String(new Date().getFullYear()), month: '', from: '', to: '', student: '', category: '', staff: '', status: '' });
  const def = REPORTS.find(r => r.id === id)!; const uses = (k: keyof Filters) => def.uses.includes(k);
  const rep = useMemo(() => buildReport(id, db, f, deskMap), [id, db, f, deskMap]);
  const set = (k: keyof Filters, v: string) => setF({ ...f, [k]: v });
  const years = [...new Set([...db.payments.map(p => p.date.slice(0, 4)), ...db.enrollments.map(e => e.startDate.slice(0, 4)), String(new Date().getFullYear())])].sort().reverse();
  const fmt = (v: string | number, h: string) => (typeof v === 'number' && h.includes('₹') ? v.toLocaleString('en-IN') : String(v));
  const sub = `${def.label} · ${db.settings.institution.name} · generated ${new Date().toLocaleDateString('en-IN')}`;
  return (
    <div>
      <PageHeader title="Reports" subtitle="All reports are calculated from your current records" actions={<>
        <Button variant="secondary" icon={<Download size={16} />} onClick={() => downloadCSV(def.label.replace(/\W+/g, '_'), rep.headers, rep.rows)}>CSV</Button>
        <Button variant="secondary" icon={<FileText size={16} />} onClick={() => tablePdf(def.label, sub, rep.headers.map(h => h.replace('₹', 'Rs')), rep.rows.map(r => r.map((v, i) => fmt(v, rep.headers[i]))), def.label.replace(/\W+/g, '_'))}>PDF</Button>
        <Button icon={<Printer size={16} />} onClick={() => window.print()}>Print</Button></>} />
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-4">
        <Card className="p-2 self-start no-print min-w-0 overflow-hidden"><nav className="flex lg:flex-col gap-1 overflow-x-auto">{REPORTS.map(r => (
          <button key={r.id} onClick={() => setId(r.id)} className={`text-left px-3 py-2 rounded-lg text-sm whitespace-nowrap transition ${r.id === id ? 'bg-brand text-white font-semibold' : 'hover:bg-tint text-ink'}`}>{r.label}</button>))}</nav></Card>
        <div className="min-w-0 space-y-4">
          <Card className="p-3 grid grid-cols-2 md:grid-cols-4 gap-2 no-print">
            {uses('year') && <Field label="Year"><Select value={f.year} onChange={e => set('year', e.target.value)}><option value="">All</option>{years.map(y => <option key={y}>{y}</option>)}</Select></Field>}
            {uses('month') && <Field label="Month"><Select value={f.month} onChange={e => set('month', e.target.value)}><option value="">All</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</Select></Field>}
            {uses('from') && <Field label="From date"><Input type="date" value={f.from} onChange={e => set('from', e.target.value)} /></Field>}
            {uses('to') && <Field label="To date"><Input type="date" value={f.to} onChange={e => set('to', e.target.value)} /></Field>}
            {uses('student') && <Field label="Student"><Select value={f.student} onChange={e => set('student', e.target.value)}><option value="">All students</option>{db.students.filter(s => !s.deleted).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
            {uses('category') && <Field label="Desk category"><Select value={f.category} onChange={e => set('category', e.target.value)}><option value="">All</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
            {uses('staff') && <Field label="Staff member"><Select value={f.staff} onChange={e => set('staff', e.target.value)}><option value="">All staff</option>{db.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
            {uses('status') && <Field label="Payment status"><Select value={f.status} onChange={e => set('status', e.target.value)}><option value="">All</option><option>Paid</option><option>Partially Paid</option><option>Pending</option></Select></Field>}
            {def.uses.length === 0 && <div className="text-sm text-mute col-span-full">No filters for this report.</div>}
          </Card>
          <Card className="overflow-hidden"><div id="print-area">
            <div className="px-4 py-3 border-b border-line"><div className="font-bold">{def.label}</div><div className="text-xs text-mute">{rep.summary}</div></div>
            <div className="overflow-x-auto">{rep.rows.length === 0 ? <EmptyState icon={<FileText size={22} />} title="No data for these filters" /> : (
              <table className="w-full"><thead><tr>{rep.headers.map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
                <tbody>{rep.rows.map((r, i) => <tr key={i} className="tr">{r.map((v, j) => <td key={j} className={`td ${typeof v === 'number' ? 'text-right tabular-nums' : ''}`}>{fmt(v, rep.headers[j])}</td>)}</tr>)}</tbody></table>)}</div>
          </div></Card>
        </div>
      </div>
    </div>
  );
}
