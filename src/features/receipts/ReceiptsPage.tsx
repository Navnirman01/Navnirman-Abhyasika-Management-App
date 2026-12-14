import { useMemo, useState } from 'react';
import { Eye, Receipt as RIcon, Search } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Button, Card, EmptyState, Input, Modal, PageHeader, Pager, Select, TableCard } from '../../components/ui';
import { fmtDate, inr } from '../../utils/format';
import { staffName, studentById } from '../../services/demo/selectors';
import ReceiptView from './ReceiptView';

const PER = 15;
export function ReceiptModal({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  return <Modal title="Payment Receipt" size="md" onClose={onClose}><ReceiptView paymentId={paymentId} /></Modal>;
}
export default function ReceiptsPage() {
  const { db } = useApp();
  const [q, setQ] = useState(''); const [staff, setStaff] = useState('all'); const [page, setPage] = useState(1); const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => db.payments.filter(p => {
    const s = studentById(db, p.studentId); const t = q.trim().toLowerCase();
    return (!t || (p.receiptNo + p.id + (s?.name ?? '') + p.studentId).toLowerCase().includes(t)) && (staff === 'all' || p.collectedBy === staff);
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [db, q, staff]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const cur = Math.min(page, pages);
  return (
    <div>
      <PageHeader title="Receipts" subtitle={`${db.payments.length} receipts issued`} />
      <Card className="p-3 mb-4 grid sm:grid-cols-3 gap-2">
        <div className="relative sm:col-span-2"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input className="pl-9" placeholder="Search receipt no., payment ID, student" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} /></div>
        <Select value={staff} onChange={e => { setStaff(e.target.value); setPage(1); }}><option value="all">All staff</option>{db.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
      </Card>
      <TableCard>
        {rows.length === 0 ? <EmptyState icon={<RIcon size={22} />} title="No receipts found" /> : (
          <table className="w-full"><thead><tr>{['Receipt No.', 'Payment ID', 'Student', 'Date', 'Amount', 'Method', 'Collected by', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{rows.slice((cur - 1) * PER, cur * PER).map(p => (
              <tr key={p.id} className="tr"><td className="td font-semibold">{p.receiptNo}</td><td className="td text-mute">{p.id}</td><td className="td">{studentById(db, p.studentId)?.name}</td>
                <td className="td">{fmtDate(p.date)}</td><td className="td font-semibold">{inr(p.amount)}</td><td className="td">{p.method}</td><td className="td">{staffName(db, p.collectedBy)}</td>
                <td className="td"><Button size="sm" variant="secondary" icon={<Eye size={14} />} onClick={() => setOpen(p.id)}>View</Button></td></tr>))}</tbody></table>
        )}
        <Pager page={cur} pages={pages} onPage={setPage} />
      </TableCard>
      {open && <ReceiptModal paymentId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
