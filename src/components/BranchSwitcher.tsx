import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { Button, Field, Input, Modal, cx } from './ui';

const num = (v: string) => Math.max(0, Math.min(500, Math.floor(Number(v) || 0)));

export function AddBranchModal({ onClose }: { onClose: () => void }) {
  const { addBranch, branches } = useApp();
  const nav = useNavigate();
  const [name, setName] = useState(() => { let i = 1; while (branches.some(b => b.name.toLowerCase() === `shakha ${i}`)) i++; return `Shakha ${i}`; });
  const [g, setG] = useState('50'); const [m, setM] = useState('34'); const [f, setF] = useState('23');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const total = num(g) + num(m) + num(f);
  const submit = async () => {
    if (name.trim().length < 2) { setErr('Enter the Shakha name.'); return; }
    if (total < 1) { setErr('Enter at least one desk.'); return; }
    setBusy(true); setErr('');
    const e = await addBranch(name, num(g), num(m), num(f));
    setBusy(false);
    if (e) setErr(e); else { onClose(); nav('/admin'); }
  };
  return (
    <Modal title="Add Shakha" size="sm" onClose={busy ? () => undefined : onClose}
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} disabled={busy} icon={<Plus size={16} />}>{busy ? 'Creating…' : 'Create Shakha'}</Button></>}>
      <div className="space-y-3">
        <p className="text-xs text-mute">A new Shakha gets its own separate students, payments, expenses, activity log, desks and settings. Staff accounts are shared.</p>
        <Field label="Shakha name"><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Shakha 1" autoFocus /></Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="General desks"><Input type="number" min={0} value={g} onChange={e => setG(e.target.value)} /></Field>
          <Field label="MPSC desks"><Input type="number" min={0} value={m} onChange={e => setM(e.target.value)} /></Field>
          <Field label="Girls desks"><Input type="number" min={0} value={f} onChange={e => setF(e.target.value)} /></Field>
        </div>
        <div className="text-xs text-mute">Total desks: <b className="text-ink">{total}</b> · you can change this later in Settings.</div>
        {err && <div role="alert" className="text-sm text-bad bg-bad/10 rounded-lg px-3 py-2">{err}</div>}
      </div>
    </Modal>
  );
}

/** Shakha switcher shown at the top of the dark sidebar: current Shakha card that opens a list + "Add Shakha". */
export function BranchSwitcher({ compact = false, large = false, onDone }: { compact?: boolean; large?: boolean; onDone?: () => void }) {
  const { branches, branch, switchBranch, staff, mode } = useApp();
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(false);
  const canAdd = mode === 'demo' || staff?.role === 'Super Admin';
  const pick = async (id: string) => { setOpen(false); if (id !== branch.id) { nav('/admin'); await switchBranch(id); } onDone?.(); };

  if (compact) {
    return (
      <div className="px-2 py-2 border-b border-white/10">
        <div title={`Shakha: ${branch.name}`} className="h-9 rounded-lg bg-white/10 text-warn inline-flex w-full items-center justify-center"><Building2 size={17} /></div>
      </div>
    );
  }
  const row = large ? 'h-10 text-[14px]' : 'h-9 text-[13px]';
  return (
    <div className="px-2.5 py-2.5 border-b border-white/10">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="w-full flex items-center gap-2.5 rounded-xl bg-white/10 hover:bg-white/15 px-2.5 py-2 text-left transition">
        <span className="w-8 h-8 rounded-lg bg-warn/20 text-warn inline-flex items-center justify-center shrink-0"><Building2 size={17} /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[9px] font-semibold tracking-[.18em] uppercase text-white/45">Shakha</span>
          <span className="block text-[14px] font-semibold truncate">{branch.name}</span>
        </span>
        <ChevronsUpDown size={15} className="text-white/50 shrink-0" />
      </button>
      {open && (
        <div className="mt-1.5 rounded-xl bg-black/20 p-1 space-y-0.5 fade-in">
          {branches.map(b => {
            const on = b.id === branch.id;
            return (
              <button key={b.id} onClick={() => void pick(b.id)} aria-pressed={on}
                className={cx('w-full flex items-center gap-2.5 rounded-lg px-2.5 text-left transition', row, on ? 'bg-white/14 text-white font-semibold' : 'text-white/70 hover:bg-white/10 hover:text-white')}>
                <span className={cx('w-1.5 h-1.5 rounded-full shrink-0', on ? 'bg-warn' : 'bg-white/25')} /><span className="truncate flex-1">{b.name}</span>{on && <Check size={15} className="text-warn shrink-0" />}
              </button>);
          })}
          {canAdd && (
            <button onClick={() => { setOpen(false); setAdding(true); }} className={cx('w-full flex items-center justify-center gap-2 rounded-lg bg-warn text-navy font-semibold hover:brightness-105 transition mt-1', row)}>
              <Plus size={16} />Add Shakha
            </button>)}
        </div>)}
      {adding && <AddBranchModal onClose={() => setAdding(false)} />}
    </div>
  );
}
