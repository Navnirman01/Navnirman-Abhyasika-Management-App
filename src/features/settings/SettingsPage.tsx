import { useState } from 'react';
import { Download, FileSpreadsheet, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import { Badge, Button, Card, ConfirmDialog, Field, Input, PageHeader, Tabs } from '../../components/ui';
import { Logo } from '../../components/Logo';
import * as repo from '../../services/demo/repository';
import { inr, toPaise } from '../../utils/format';
import { DEFAULT_FEES, cleanFees, getFeeConfig, tariffTable, type FeeConfig } from '../../utils/fees';
import { defaultSettings } from '../../services/demo/seed';
import { sectionSize } from '../../utils/desks';
import type { Settings } from '../../types';
import { buildDatasets, exportCsv, exportWorkbook } from '../../utils/exportAll';

type Tab = 'inst' | 'desks' | 'fees' | 'staff' | 'receipt' | 'look' | 'export' | 'data';
export default function SettingsPage() {
  const { db, act, resetDemo, mode, staff, toast } = useApp(); const [busy, setBusy] = useState(false);
  const [fx, setFx] = useState<FeeConfig>(() => structuredClone(getFeeConfig()));
  const fxOk = !!cleanFees(fx); const fxDirty = JSON.stringify(fx) !== JSON.stringify(getFeeConfig());
  const [tab, setTab] = useState<Tab>('inst');
  const [d, setD] = useState<Settings>(() => structuredClone(db.settings));
  const [confirm, setConfirm] = useState<null | 'reset' | 'empty'>(null);
  const save = (msg: string, next = d) => act((x, by) => repo.updateSettings(x, by, { ...next, fees: next.fees ?? x.settings.fees }), msg); // other tabs never wipe the saved fees
  const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));
  const total = d.desks.general + d.desks.mpsc + d.desks.girls;
  const inst = (k: keyof Settings['institution'], v: string) => setD({ ...d, institution: { ...d.institution, [k]: v } });
  return (
    <div>
      <PageHeader title="Settings" subtitle="Institution, desks, fees and application preferences" />
      <Tabs value={tab as string} onChange={t => setTab(t as Tab)} tabs={[{ id: 'inst', label: 'Institution' }, { id: 'desks', label: 'Desks' }, { id: 'fees', label: 'Fees' }, { id: 'staff', label: 'Staff' }, { id: 'receipt', label: 'Receipts' }, { id: 'look', label: 'Appearance' }].concat(staff?.role === 'Super Admin' ? [{ id: 'export', label: 'Export data' }] : []).concat(mode === 'demo' ? [{ id: 'data', label: 'Demo Data' }] : [])} />
      <Card className="p-5 mt-4 max-w-3xl">
        {tab === 'inst' && (<div className="space-y-4">
          <div className="flex items-center gap-4"><Logo size={72} /><div className="text-sm text-mute">The Navnirman Abhyasika logo is used on receipts, ID cards and the app.</div></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Institution name (English)"><Input value={d.institution.name} onChange={e => inst('name', e.target.value)} /></Field>
            <Field label="Institution name (Marathi)"><Input className="font-mr" value={d.institution.nameMr} onChange={e => inst('nameMr', e.target.value)} /></Field>
            <Field label="Tagline"><Input value={d.institution.tagline} onChange={e => inst('tagline', e.target.value)} /></Field>
            <Field label="Phone"><Input value={d.institution.phone} onChange={e => inst('phone', e.target.value)} /></Field>
            <Field label="Email" className="sm:col-span-2"><Input type="email" value={d.institution.email} onChange={e => inst('email', e.target.value)} /></Field>
            <Field label="Address" className="sm:col-span-2"><Input value={d.institution.address} onChange={e => inst('address', e.target.value)} /></Field>
          </div><Button onClick={() => save('Institution settings saved.')}>Save changes</Button></div>)}
        {tab === 'desks' && (<div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            {(['general', 'mpsc', 'girls'] as const).map(c => <Field key={c} label={`${c === 'mpsc' ? 'MPSC' : c[0].toUpperCase() + c.slice(1)} desks`} hint={`${sectionSize(d.desks[c], d.desks.sections)} per section`}><Input type="number" min={0} value={d.desks[c]} onChange={e => setD({ ...d, desks: { ...d.desks, [c]: num(e.target.value) } })} /></Field>)}
          </div>
          <div className="grid sm:grid-cols-3 gap-3"><Field label="Total desks (calculated)"><Input readOnly value={total} /></Field><Field label="Sections per category"><Input type="number" min={1} max={6} value={d.desks.sections} onChange={e => setD({ ...d, desks: { ...d.desks, sections: num(e.target.value) } })} /></Field>
            <Field label="Desk numbering"><Input readOnly value="G001 · M051 · F085 (seat no.)" /></Field></div>
          <p className="text-xs text-mute">Total always equals General + MPSC + Girls. Desks that are in use cannot be removed. Default distribution: 50 / 34 / 23 = 107 (seats 1–107, as per the floor plan).</p>
          <div className="flex gap-2"><Button onClick={() => save(`Desk configuration saved — ${total} desks.`)}>Save desk settings</Button><Button variant="secondary" onClick={() => setD({ ...d, desks: { general: 50, mpsc: 34, girls: 23, sections: 1 } })}>Use 50 / 34 / 23</Button></div></div>)}
        {tab === 'fees' && (<div className="space-y-4">
          <div className="text-sm text-mute">Monthly fee depends on the desk (seat number); Morning and Night shifts pay the same. Change an amount and press <b>Save fees</b> — new admissions, renewals and reports use it from then on. Fees already collected are not changed.</div>
          <div className="overflow-x-auto rounded-xl border border-line"><table className="w-full text-sm"><thead><tr>{['Section', 'Type', 'Seat numbers', '1 month (₹)', '3 months'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{fx.bands.map((bd, i) => { const r = tariffTable(fx)[i]; return <tr key={i} className="border-t border-line"><td className="td font-semibold">{r.category}</td><td className="td"><Badge tone={r.type === 'Premium' ? 'orange' : 'gray'}>{r.type}</Badge></td><td className="td">{r.seats}</td>
              <td className="td"><Input type="number" min={1} className="w-28" value={bd.fee / 100} onChange={e => setFx({ ...fx, bands: fx.bands.map((x, j) => j === i ? { ...x, fee: toPaise(e.target.value) } : x) })} /></td><td className="td">{inr(r.quarter)}</td></tr>; })}</tbody></table></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Without desk (₹ / month)"><Input type="number" min={0} value={fx.noDesk / 100} onChange={e => setFx({ ...fx, noDesk: toPaise(e.target.value) })} /></Field>
            <Field label="Registration fee (₹, once)" hint="Not refundable"><Input type="number" min={0} value={fx.reg / 100} onChange={e => setFx({ ...fx, reg: toPaise(e.target.value) })} /></Field>
            <Field label="Deposit (₹)" hint="Refundable after 3 months"><Input type="number" min={0} value={fx.deposit / 100} onChange={e => setFx({ ...fx, deposit: toPaise(e.target.value) })} /></Field>
            <Field label="Discount for 3 months in one go (₹)"><Input type="number" min={0} value={fx.quarterDiscount / 100} onChange={e => setFx({ ...fx, quarterDiscount: toPaise(e.target.value) })} /></Field>
          </div>
          {!fxOk && <div className="text-xs text-bad">Every seat fee must be above ₹0 and amounts cannot be negative.</div>}
          <div className="flex flex-wrap gap-2"><Button disabled={!fxOk || !fxDirty} onClick={() => save('Fees saved.', { ...db.settings, fees: fx })}>Save fees</Button><Button variant="secondary" icon={<RotateCcw size={16} />} disabled={!fxDirty} onClick={() => setFx(getFeeConfig())}>Undo changes</Button><Button variant="ghost" onClick={() => setFx(structuredClone(DEFAULT_FEES))}>Fill default fees</Button></div>
          <p className="text-xs text-mute">Joining in the middle of a month: the first month is charged per day (monthly fee ÷ 30 × remaining days). Renewal always falls on the 1st; fee is due by the 3rd, late fee ₹30 per day after that. A seat with fee ₹700 or more is shown as Premium (gold border on the floor plan). Seat ranges follow the floor plan and cannot be changed here.</p></div>)}
        {tab === 'staff' && (<div className="space-y-3">{db.staff.map(s => <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-tint"><div><div className="font-medium">{s.name}</div><div className="text-xs text-mute">{s.role}</div></div>{mode === 'demo' && <Badge tone="orange">Demo</Badge>}</div>)}<Link to="/admin/staff"><Button variant="secondary">Manage staff profiles</Button></Link></div>)}
        {tab === 'receipt' && (<div className="space-y-4"><Field label="Receipt number prefix" hint={`Example: ${d.receiptPrefix}${new Date().getFullYear()}0001. Applies to new receipts only.`}><Input value={d.receiptPrefix} maxLength={8} onChange={e => setD({ ...d, receiptPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} /></Field>
          <div className="text-sm text-mute">Business details on receipts come from the Institution tab.</div><Button disabled={!d.receiptPrefix} onClick={() => save('Receipt settings saved.')}>Save</Button></div>)}
        {tab === 'export' && staff?.role === 'Super Admin' && (() => { const sets = buildDatasets(db); return (<div className="space-y-4">
          <div className="text-sm text-mute">Download everything the app stores. Keep these files safe — they contain students' personal details. Photos are not included. Deleted students and enrollments are included with “Deleted = Yes”.</div>
          <div className="rounded-xl bg-tint p-4 space-y-2"><div className="font-semibold">All data in one Excel file</div><div className="text-xs text-mute">One sheet each: {sets.map(x => x.label).join(' · ')}</div>
            <Button icon={<FileSpreadsheet size={16} />} disabled={busy} onClick={async () => { setBusy(true); try { await exportWorkbook(sets); toast('ok', 'Excel file downloaded.'); } catch { toast('err', 'Could not create the Excel file.'); } finally { setBusy(false); } }}>{busy ? 'Preparing…' : 'Download all data (Excel)'}</Button></div>
          <div className="rounded-xl border border-line p-4 space-y-2"><div className="font-semibold">Download one kind of data (CSV)</div>
            <div className="grid sm:grid-cols-2 gap-2">{sets.map(x => <div key={x.id} className="flex items-center justify-between gap-2 rounded-lg bg-tint px-3 py-2"><div className="text-sm"><b>{x.label}</b> <span className="text-mute">· {x.rows.length} rows</span></div><div className="flex gap-1"><Button size="sm" variant="secondary" icon={<Download size={14} />} onClick={() => exportCsv(x)}>CSV</Button><Button size="sm" variant="secondary" icon={<FileSpreadsheet size={14} />} onClick={() => exportWorkbook([x], `Navnirman_${x.label.replace(/\W+/g, '_')}_${new Date().toISOString().slice(0, 10)}`).catch(() => toast('err', 'Could not create the Excel file.'))}>Excel</Button></div></div>)}</div></div>
        </div>); })()}
        {tab === 'look' && (<div className="space-y-4"><div className="grid grid-cols-2 gap-3 max-w-sm">
          {[false, true].map(m => <button key={String(m)} onClick={() => { setD({ ...d, dark: m }); save(m ? 'Dark mode enabled.' : 'Light mode enabled.', { ...d, dark: m }); }} className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 ${db.settings.dark === m ? 'border-brand bg-tint' : 'border-line'}`}>{m ? <Moon /> : <Sun />}<span className="text-sm font-medium">{m ? 'Dark' : 'Light'}</span></button>)}</div></div>)}
        {tab === 'data' && (<div className="space-y-4"><p className="text-sm text-mute">All data lives in this browser's localStorage. Nothing is synced to a server.</p>
          <div className="flex flex-wrap gap-2"><Button variant="secondary" icon={<RotateCcw size={16} />} onClick={() => setConfirm('reset')}>Restore default demo data</Button><Button variant="danger" icon={<Trash2 size={16} />} onClick={() => setConfirm('empty')}>Reset — clear all records</Button></div></div>)}
      </Card>
      {confirm && <ConfirmDialog danger title={confirm === 'reset' ? 'Restore default demo data?' : 'Clear all records?'} message={confirm === 'reset' ? 'All your changes will be replaced by the original demo data (107 desks, students, payments…).' : 'Students, enrollments, payments, expenses and logs will be deleted. Desks, staff and settings are kept.'} confirmLabel={confirm === 'reset' ? 'Restore' : 'Clear all'} onClose={() => setConfirm(null)} onConfirm={() => { resetDemo(confirm === 'empty'); setD(structuredClone(defaultSettings())); }} />}
    </div>
  );
}
