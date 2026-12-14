import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Receipt } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../contexts/AppContext';
import { Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Select, StatCard, TableCard, Textarea } from '../../components/ui';
import * as repo from '../../services/demo/repository';
import { fmtDate, inr, monthKey, monthLabel, toPaise, todayStr } from '../../utils/format';
import { staffName } from '../../services/demo/selectors';
import type { Expense, ExpenseCategory, PayMethod } from '../../types';

export const EXP_CATS: ExpenseCategory[] = ['Rent', 'Electricity', 'Internet', 'Maintenance', 'Furniture', 'Cleaning', 'Other'];
export default function ExpensesPage() {
  const { db, act } = useApp();
  const [month, setMonth] = useState(todayStr().slice(0, 7)); const [cat, setCat] = useState('all');
  const [form, setForm] = useState<null | { id?: string; category: ExpenseCategory; amount: string; date: string; description: string; method: PayMethod }>(null);
  const [del, setDel] = useState<Expense | null>(null);
  const rows = db.expenses.filter(e => (!month || e.date.startsWith(month)) && (cat === 'all' || e.category === cat)).sort((a, b) => b.date.localeCompare(a.date));
  const total = rows.reduce((a, e) => a + e.amount, 0);
  const chart = useMemo(() => { const m: Record<string, number> = {}; db.expenses.forEach(e => { const k = monthKey(e.date); m[k] = (m[k] || 0) + e.amount / 100; }); return Object.entries(m).sort().slice(-6).map(([k, v]) => ({ m: monthLabel(k), v })); }, [db.expenses]);
  const byCat = EXP_CATS.map(c => ({ c, v: rows.filter(e => e.category === c).reduce((a, e) => a + e.amount, 0) })).filter(x => x.v > 0);
  const open = (e?: Expense) => setForm(e ? { id: e.id, category: e.category, amount: String(e.amount / 100), date: e.date, description: e.description, method: e.method } : { category: 'Other', amount: '', date: todayStr(), description: '', method: 'Cash' });
  return (
    <div>
      <PageHeader title="Expenses" subtitle="Track running costs of the study library" actions={<Button icon={<Plus size={16} />} onClick={() => open()}>Add Expense</Button>} />
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <StatCard label={month ? `Total · ${monthLabel(month)}` : 'Total'} value={inr(total)} icon={<Receipt size={20} />} tone="red" />
        <Card className="p-4 sm:col-span-2"><div className="text-xs text-mute mb-2">By category</div><div className="flex flex-wrap gap-2">{byCat.length === 0 ? <span className="text-sm text-mute">No expenses in this period.</span> : byCat.map(x => <span key={x.c} className="px-3 py-1 rounded-full bg-tint text-xs"><b>{x.c}</b> {inr(x.v)}</span>)}</div></Card>
      </div>
      <Card className="p-4 mb-4"><div className="font-semibold mb-2 text-sm">Monthly expenses</div><div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="m" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`} /><Bar dataKey="v" fill="#D94C4C" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
      <Card className="p-3 mb-4 grid grid-cols-2 gap-2"><Input type="month" value={month} onChange={e => setMonth(e.target.value)} /><Select value={cat} onChange={e => setCat(e.target.value)}><option value="all">All categories</option>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</Select></Card>
      <TableCard>{rows.length === 0 ? <EmptyState icon={<Receipt size={22} />} title="No expenses" text="Add an expense or change the filters." /> : (
        <table className="w-full"><thead><tr>{['Date', 'Category', 'Description', 'Method', 'Amount', 'Added by', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.map(e => <tr key={e.id} className="tr"><td className="td">{fmtDate(e.date)}</td><td className="td">{e.category}</td><td className="td max-w-64 truncate">{e.description}</td><td className="td">{e.method}</td><td className="td font-semibold">{inr(e.amount)}</td><td className="td">{staffName(db, e.addedBy)}</td>
            <td className="td"><div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => open(e)} aria-label="Edit"><Pencil size={14} /></Button><Button size="sm" variant="ghost" onClick={() => setDel(e)} aria-label="Delete"><Trash2 size={14} className="text-bad" /></Button></div></td></tr>)}</tbody></table>)}</TableCard>
      {form && (
        <Modal title={form.id ? 'Edit Expense' : 'Add Expense'} size="sm" onClose={() => setForm(null)} footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
          <Button onClick={() => { if (act((d, by) => repo.saveExpense(d, by, { category: form.category, amount: toPaise(form.amount), date: form.date, description: form.description, method: form.method }, form.id), 'Expense saved.')) setForm(null); }}>Save</Button></>}>
          <div className="space-y-3">
            <Field label="Category"><Select value={form.category} onChange={e => setForm({ ...form, category: e.target.value as ExpenseCategory })}>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Amount (₹)"><Input type="number" min={0} value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label="Date"><Input type="date" max={todayStr()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Payment method"><Select value={form.method} onChange={e => setForm({ ...form, method: e.target.value as PayMethod })}>{(['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other'] as PayMethod[]).map(m => <option key={m}>{m}</option>)}</Select></Field>
            <Field label="Description"><Textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></Field>
          </div>
        </Modal>)}
      {del && <ConfirmDialog danger title="Delete expense?" message={`${del.category} — ${inr(del.amount)} on ${fmtDate(del.date)} will be removed.`} confirmLabel="Delete" onClose={() => setDel(null)} onConfirm={() => act((d, by) => repo.deleteExpense(d, by, del.id), 'Expense deleted.')} />}
    </div>
  );
}
