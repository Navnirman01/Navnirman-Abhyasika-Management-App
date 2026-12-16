import { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Avatar, Badge, Button, Card, ConfirmDialog, Field, Input, Modal, PageHeader, Select } from '../../components/ui';
import * as repo from '../../services/demo/repository';
import { inr } from '../../utils/format';
import type { Role, Staff } from '../../types';

export default function StaffPage() {
  const { db, staff: me, login, act, mode } = useApp(); const cloud = mode === 'cloud'; const [edit, setEdit] = useState<Staff | null>(null); const [add, setAdd] = useState(false);
  const isAdmin = me?.role === 'Super Admin';
  const stat = (id: string) => ({
    adm: db.students.filter(s => s.createdBy === id && !s.imported).length, enr: db.enrollments.filter(e => e.createdBy === id && !e.imported).length,
    pay: db.payments.filter(p => p.collectedBy === id), exp: db.expenses.filter(e => e.addedBy === id).length,
  });
  return (
    <div>
      <PageHeader title="Staff Management" subtitle={cloud ? "Staff accounts — each person signs in with their own email and password" : "Demo staff profiles — switch user to test attribution"} actions={cloud ? (isAdmin ? <Button icon={<Plus size={16} />} onClick={() => setAdd(true)}>Add Staff</Button> : <Badge tone="green">Live</Badge>) : <Badge tone="orange">Demo Mode · no real authentication</Badge>} />
      <div className="grid md:grid-cols-3 gap-4">
        {db.staff.map(s => { const t = stat(s.id); return (
          <Card key={s.id} className="p-5">
            <div className="flex items-center gap-3"><Avatar name={s.name} size={52} /><div className="min-w-0"><div className="font-semibold truncate">{s.name}</div>{s.active === false && <Badge tone="orange">Pending approval</Badge>} <Badge tone={s.role === 'Super Admin' ? 'navy' : s.role === 'Manager' ? 'blue' : 'gray'}>{s.role}</Badge></div></div>
            <div className="grid grid-cols-2 gap-2 mt-4 text-center">
              <div className="rounded-xl bg-tint p-2"><div className="font-bold">{t.adm}</div><div className="text-[11px] text-mute">Students added</div></div>
              <div className="rounded-xl bg-tint p-2"><div className="font-bold">{t.enr}</div><div className="text-[11px] text-mute">Admissions</div></div>
              <div className="rounded-xl bg-tint p-2"><div className="font-bold">{t.pay.length}</div><div className="text-[11px] text-mute">Payments collected</div></div>
              <div className="rounded-xl bg-tint p-2"><div className="font-bold">{inr(t.pay.reduce((a, p) => a + p.amount, 0))}</div><div className="text-[11px] text-mute">Amount collected</div></div>
            </div>
            <div className="text-xs text-mute mt-3">{t.exp} expenses added</div>
            <div className="flex gap-2 mt-4">{!cloud && <Button size="sm" className="flex-1" variant={me?.id === s.id ? 'success' : 'primary'} disabled={me?.id === s.id} icon={<ShieldCheck size={14} />} onClick={() => login(s.id)}>{me?.id === s.id ? 'Current user' : 'Switch to'}</Button>}<Button size="sm" variant="secondary" className={cloud ? "flex-1" : ""} onClick={() => setEdit(s)}>{cloud ? (s.active === false ? "Review & approve" : "Edit") : "Edit"}</Button></div>
          </Card>); })}
      </div>
      <Card className="p-4 mt-4 text-sm text-mute">Admissions, payments and every change are recorded under the staff member who was signed in. Students added in bulk through Excel import are <b>not</b> credited to anyone until a staff member enrols them.</Card>
      {edit && <EditStaff s={edit} onClose={() => setEdit(null)} act={act} />}
      {add && <AddStaff onClose={() => setAdd(false)} />}
    </div>
  );
}
function EditStaff({ s, onClose, act }: { s: Staff; onClose: () => void; act: ReturnType<typeof useApp>['act'] }) {
  const { resetStaffPassword, staff: me, toast } = useApp(); const [pw, setPw] = useState('');
  const [name, setName] = useState(s.name); const [role, setRole] = useState<Role>(s.role); const [active, setActive] = useState(s.active !== false); const cloud = useApp().mode === 'cloud';
  const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  const canPw = cloud && me?.role === 'Super Admin';
  const saveProfile = () => { if (act((d, by) => repo.updateStaff(d, by, s.id, { name, role, active: cloud ? active : undefined }), 'Staff updated.')) onClose(); };
  // a password is only changed after the Super Admin confirms in a dialog
  const askConfirm = (): boolean => { if (pw.length < 6) { toast('err', 'Password must be at least 6 characters.'); return false; } setAsk(true); return true; };
  const doChange = async (thenSave: boolean) => {
    setBusy(true); const m = await resetStaffPassword(s.id, pw); setBusy(false); setAsk(false);
    if (m) { toast('err', m); return; }
    toast('ok', 'Password changed. ' + (s.id === me?.id ? 'Your other devices are signed out.' : s.name + ' is signed out on all devices.')); setPw('');
    if (thenSave) saveProfile();
  };
  return (<>
    <Modal title="Edit staff profile" size="sm" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => { if (canPw && pw.length > 0) askConfirm(); else saveProfile(); }}>Save</Button></>}>
      <div className="space-y-3"><Field label="Name"><Input value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Role"><Select value={role} onChange={e => setRole(e.target.value as Role)}>{['Super Admin', 'Manager', 'Staff'].map(r => <option key={r}>{r}</option>)}</Select></Field>{cloud && <Field label="Access"><Select value={active ? "1" : "0"} onChange={e => setActive(e.target.value === "1")}><option value="1">Active — can sign in</option><option value="0">Disabled / pending approval</option></Select></Field>}
        {canPw && <Field label="Set new password" hint="Leave empty to keep the current password · min 6 characters"><div className="flex gap-2"><Input type="text" autoComplete="off" value={pw} onChange={e => setPw(e.target.value)} /><Button variant="secondary" disabled={busy} onClick={askConfirm}>Change</Button></div></Field>}
      </div>
    </Modal>
    {ask && <ConfirmDialog title="Change password?" confirmLabel="Yes, change password" danger onClose={() => setAsk(false)} onConfirm={() => void doChange(true)}
      message={<>Change the password of <b>{s.name}</b>? They will be <b>signed out on every device</b> and must sign in again with the new password.</>} />}
  </>);
}

function AddStaff({ onClose }: { onClose: () => void }) {
  const { addStaffUser, toast } = useApp();
  const [v, setV] = useState({ name: '', email: '', password: '', role: 'Staff' }); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async () => {
    setErr(''); setBusy(true); const m = await addStaffUser(v.email, v.password, v.name, v.role); setBusy(false);
    if (m) setErr(m); else { toast('ok', `${v.name} can now sign in with ${v.email.trim().toLowerCase()}.`); onClose(); }
  };
  return (
    <Modal title="Add staff login" size="sm" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={submit}>{busy ? 'Creating…' : 'Create login'}</Button></>}>
      <div className="space-y-3">
        <Field label="Full name"><Input value={v.name} onChange={e => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Email (used to sign in)"><Input type="email" autoComplete="off" value={v.email} onChange={e => setV({ ...v, email: e.target.value })} /></Field>
        <Field label="Password" hint="Set it for them · min 6 characters · you can change it later"><Input type="text" autoComplete="off" value={v.password} onChange={e => setV({ ...v, password: e.target.value })} /></Field>
        <Field label="Role"><Select value={v.role} onChange={e => setV({ ...v, role: e.target.value })}>{['Staff', 'Manager', 'Super Admin'].map(r => <option key={r}>{r}</option>)}</Select></Field>
        {err && <div role="alert" className="text-sm text-bad bg-bad/10 rounded-lg px-3 py-2">{err}</div>}
      </div>
    </Modal>
  );
}
