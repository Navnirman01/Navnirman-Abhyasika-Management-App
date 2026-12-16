import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Armchair, Bell, BookmarkCheck, ChevronRight, ClipboardList, CreditCard, Download, FileBarChart, IdCard, LayoutDashboard, LogOut, Menu, Receipt, Search, Settings, ShieldCheck, Users, UserCog, Wallet, WifiOff, X, Share, PlusSquare, Pin, PinOff, PanelLeftClose, PanelLeftOpen, Grid2x2 } from 'lucide-react';
import { useApp, useInstall, useOnline } from '../contexts/AppContext';
import { Logo } from '../components/Logo';
import { BranchSwitcher } from '../components/BranchSwitcher';
import { lateDays } from '../utils/fees';
import { Avatar, Badge, Button, Modal, cx } from '../components/ui';
import { addDays, fmtDate, daysBetween, todayStr, CATEGORY_LABEL } from '../utils/format';
import type { Category } from '../types';

export const NAV = [
  { group: 'Overview', to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { group: 'Library', to: '/admin/desks', label: 'Desk Management', icon: Armchair },
  { group: 'Library', to: '/admin/students', label: 'Students', icon: Users },
  { group: 'Library', to: '/admin/enrollments', label: 'Enrollments', icon: ClipboardList },
  { group: 'Library', to: '/admin/bookings', label: 'Enquiries', icon: BookmarkCheck },
  { group: 'Accounts', to: '/admin/payments', label: 'Payments', icon: Wallet },
  { group: 'Accounts', to: '/admin/receipts', label: 'Receipts', icon: Receipt },
  { group: 'Tools', to: '/admin/id-cards', label: 'ID Card Generator', icon: IdCard },
  { group: 'Accounts', to: '/admin/expenses', label: 'Expenses', icon: CreditCard },
  { group: 'Accounts', to: '/admin/reports', label: 'Reports', icon: FileBarChart },
  { group: 'Admin', to: '/admin/staff', label: 'Staff Management', icon: UserCog },
  { group: 'Admin', to: '/admin/activity', label: 'Activity Logs', icon: Activity },
  { group: 'Admin', to: '/admin/settings', label: 'Settings', icon: Settings },
];

function SidebarContent({ onNav, compact = false, pinned = true, onTogglePin }: { onNav?: () => void; compact?: boolean; pinned?: boolean; onTogglePin?: () => void }) {
  const { db, logout } = useApp();
  return (
    <div className="h-full flex flex-col sidebar-bg text-white overflow-hidden">
      <div className="pt-safe">
        <div className={cx('flex items-center gap-3 border-b border-white/10', compact ? 'justify-center px-2 pt-5 pb-4' : 'px-5 pt-5 pb-4')}>
          <Logo onDark size={compact ? 32 : 40} />
          {!compact && (<>
            <div className="min-w-0 flex-1"><div className="font-mrd text-[18px] leading-tight truncate">{db.settings.institution.nameMr}</div><div className="text-[9px] tracking-[.2em] uppercase text-white/50 truncate">{db.settings.institution.name}</div></div>
          </>)}
        </div>
      </div>
      <BranchSwitcher compact={compact} />
      <nav className="flex-1 overflow-y-auto thin-scroll px-2 py-1.5">
        {['Overview', 'Library', 'Accounts', 'Tools', 'Admin'].map((g, gi) => (
          <div key={g} className={compact ? 'mb-0.5' : 'mb-1.5'}>
            {compact ? (gi > 0 && <div className="mx-3 my-1.5 border-t border-white/10" />)
              : <div className="px-3 pt-1 pb-1 text-[9.5px] font-semibold tracking-[.2em] uppercase text-white/35">{g}</div>}
            {NAV.filter(n => n.group === g).map(n => (
              <NavLink key={n.to} to={n.to} end={n.end} onClick={onNav} title={compact ? n.label : undefined}
                className={({ isActive }) => cx('relative flex items-center h-8 rounded-lg text-[13px] transition', compact ? 'justify-center' : 'gap-3 px-3', isActive ? 'bg-white/12 text-white font-semibold' : 'text-white/65 hover:bg-white/8 hover:text-white')}>
                {({ isActive }) => (<>{isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-warn" />}<n.icon size={17} className={cx('shrink-0', isActive && 'text-warn')} />{!compact && <span className="truncate">{n.label}</span>}</>)}
              </NavLink>))}
          </div>))}
      </nav>
      <div className="p-2 border-t border-white/10 pb-safe">
        <div className="flex items-center gap-1">
          <button onClick={logout} title={compact ? 'Logout' : undefined} className={cx('flex items-center h-9 rounded-lg text-[13px] text-white/70 hover:bg-white/10 hover:text-white', compact ? 'w-full justify-center' : 'flex-1 gap-3 px-3')}><LogOut size={17} />{!compact && 'Logout'}</button>
          {!compact && onTogglePin && (
            <button onClick={onTogglePin} aria-pressed={pinned} title={pinned ? 'Unlock — sidebar will auto-collapse' : 'Lock sidebar open'}
              className={cx('w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 transition', pinned ? 'bg-warn/20 text-warn' : 'text-white/55 hover:bg-white/10 hover:text-white')}>{pinned ? <Pin size={16} /> : <PinOff size={16} />}</button>)}
        </div>
        {!compact && <div className="text-[9px] uppercase tracking-[.3em] text-warn/70 px-3 pt-1">{db.settings.institution.tagline}</div>}
      </div>
    </div>
  );
}


/** Phone menu: the same dark sidebar, sliding in from the left, with a close button that sits in the brand row. */
function MobileMenu({ onClose }: { onClose: () => void }) {
  const { db, logout, staff } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const go = (to: string) => { nav(to); onClose(); };
  return (
    <div className="lg:hidden fixed inset-0 z-50 no-print" role="dialog" aria-label="Menu">
      <div className="absolute inset-0 bg-navy/60" onClick={onClose} />
      <aside className="absolute inset-y-0 left-0 w-[76vw] max-w-[290px] drawer-in shadow-2xl">
        <div className="h-full flex flex-col sidebar-bg text-white overflow-hidden">
          <div className="pt-safe">
            <div className="flex items-center gap-3 pl-4 pr-3 pt-4 pb-3 border-b border-white/10">
              <Logo onDark size={38} />
              <div className="min-w-0 flex-1"><div className="font-mrd text-[16px] leading-tight truncate">{db.settings.institution.nameMr}</div><div className="text-[8.5px] tracking-[.18em] uppercase text-white/50 truncate">{db.settings.institution.name}</div></div>
              <button onClick={onClose} className="w-8 h-8 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 inline-flex items-center justify-center" aria-label="Close menu"><X size={17} /></button>
            </div>
          </div>
          <BranchSwitcher large onDone={onClose} />
          <nav className="flex-1 overflow-y-auto thin-scroll px-2.5 py-2">
            {['Overview', 'Library', 'Accounts', 'Tools', 'Admin'].map(g => (
              <div key={g} className="mb-2">
                <div className="px-3 pt-1 pb-1 text-[9.5px] font-semibold tracking-[.2em] uppercase text-white/35">{g}</div>
                {NAV.filter(n => n.group === g).map(n => {
                  const active = n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to);
                  return (
                    <button key={n.to} onClick={() => go(n.to)} className={cx('relative w-full flex items-center gap-3 px-3 h-10 rounded-lg text-[14px] text-left transition', active ? 'bg-white/12 text-white font-semibold' : 'text-white/70 active:bg-white/10')}>
                      {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-warn" />}
                      <n.icon size={18} className={cx('shrink-0', active && 'text-warn')} /><span className="truncate">{n.label}</span>
                    </button>);
                })}
              </div>))}
          </nav>
          <div className="px-2.5 pt-2 border-t border-white/10" style={{ paddingBottom: 'max(.75rem, env(safe-area-inset-bottom))' }}>
            {staff && <div className="flex items-center gap-2.5 px-3 pb-2"><Avatar name={staff.name} size={28} /><div className="min-w-0"><div className="text-[12.5px] font-medium truncate">{staff.name}</div><div className="text-[10.5px] text-white/50">{staff.role}</div></div></div>}
            <button onClick={() => { onClose(); logout(); }} className="w-full flex items-center gap-3 px-3 h-10 rounded-lg text-[14px] text-white/75 active:bg-white/10"><LogOut size={18} />Logout</button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function GlobalSearch() {
  const { db, deskMap } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const res = useMemo(() => {
    const t = q.trim().toLowerCase(); if (t.length < 2) return { st: [], dk: [] };
    return {
      st: db.students.filter(s => !s.deleted && s.name.toLowerCase().includes(t) || s.id.toLowerCase().includes(t) || s.mobile.includes(t)).slice(0, 5),
      dk: [...deskMap.values()].filter(d => d.desk.id.toLowerCase().includes(t)).slice(0, 4),
    };
  }, [q, db.students, deskMap]);
  const go = (to: string) => { nav(to); setQ(''); setOpen(false); };
  return (
    <div ref={ref} className="relative flex-1 max-w-md">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Search students, ID, mobile, desk…" className="input pl-9 bg-bg" />
      {open && q.trim().length >= 2 && (
        <div className="absolute top-12 left-0 right-0 card p-2 z-40 max-h-96 overflow-y-auto fade-in">
          {res.st.length + res.dk.length === 0 && <div className="p-3 text-sm text-mute">No results for “{q}”.</div>}
          {res.st.map(s => <button key={s.id} onClick={() => go(`/admin/students/${s.id}`)} className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-tint text-left"><Avatar name={s.name} photo={s.photo} size={30} /><div className="min-w-0"><div className="text-sm font-medium truncate">{s.name}</div><div className="text-xs text-mute">{s.id} · {s.mobile}</div></div></button>)}
          {res.dk.map(d => <button key={d.desk.id} onClick={() => go(`/admin/desks/${d.desk.category}?q=${d.desk.id}`)} className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-tint text-left"><Armchair size={18} className="text-brand" /><div className="text-sm"><b>{d.desk.id}</b> <span className="text-mute">· {CATEGORY_LABEL[d.desk.category]} · {d.status}</span></div></button>)}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { db } = useApp();
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const items = useMemo(() => {
    const t = todayStr(); const out: { id: string; text: string; to: string; tone: 'orange' | 'red' | 'blue' }[] = [];
    db.enrollments.filter(e => e.active).forEach(e => {
      const d = daysBetween(t, e.validTill); const s = db.students.find(x => x.id === e.studentId);
      if (d < 0) { const late = lateDays(addDays(e.validTill, 1), t); out.push({ id: e.id, text: `${s?.name}'s renewal is overdue (${e.deskId || 'No desk'})${late > 0 ? ' — ' + late + ' day' + (late === 1 ? '' : 's') + ' late, add late penalty' : ''}`, to: `/admin/payments?student=${e.studentId}`, tone: 'red' }); }
      else if (d <= 7) out.push({ id: e.id, text: `Renewal due: ${s?.name} — valid till ${fmtDate(e.validTill)} (${e.deskId || 'No desk'}). Renew from ${fmtDate(addDays(e.validTill, 1))}`, to: `/admin/payments?student=${e.studentId}`, tone: 'orange' });
    });
    db.reservations.filter(r => r.status === 'active' && daysBetween(t, r.until) <= 2 && r.until >= t).forEach(r => out.push({ id: r.id, text: r.deskId ? `Reservation of ${r.deskId} (${r.name}) ends ${fmtDate(r.until)}` : `${r.name} is expected for admission on ${fmtDate(r.until)}`, to: '/admin/bookings', tone: 'blue' }));
    return out;
  }, [db]);
  const nav = useNavigate();
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} className="relative p-2 rounded-lg text-mute hover:bg-tint" aria-label="Notifications">
        <Bell size={20} />{items.length > 0 && <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-bad text-white text-[10px] font-bold flex items-center justify-center">{items.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-11 w-80 max-w-[calc(100vw-2rem)] card p-2 z-40 max-h-96 overflow-y-auto fade-in">
          <div className="px-2 py-1.5 text-xs font-semibold text-mute">NOTIFICATIONS</div>
          {items.length === 0 && <div className="p-3 text-sm text-mute">You're all caught up.</div>}
          {items.map(i => <button key={i.id} onClick={() => { nav(i.to); setOpen(false); }} className="w-full text-left p-2 rounded-lg hover:bg-tint text-sm flex gap-2"><span className={cx('w-2 h-2 rounded-full mt-1.5 shrink-0', i.tone === 'red' ? 'bg-bad' : i.tone === 'orange' ? 'bg-warn' : 'bg-brand')} />{i.text}</button>)}
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const { db, staff, login, logout, mode } = useApp();
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  if (!staff) return null;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl hover:bg-tint">
        <Avatar name={staff.name} size={32} />
        <div className="hidden md:block text-left leading-tight"><div className="text-sm font-semibold max-w-32 truncate">{staff.name}</div><div className="text-[11px] text-mute">{staff.role}</div></div>
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-72 card p-2 z-40 fade-in">
          {mode === 'cloud' ? <div className="px-2 py-2 flex items-center gap-3"><Avatar name={staff.name} size={36} /><div className="min-w-0"><div className="text-sm font-semibold truncate">{staff.name}</div><div className="text-xs text-mute">{staff.role} · signed in</div></div></div>
          : <div className="px-2 py-1.5 flex items-center justify-between"><span className="text-xs font-semibold text-mute">SWITCH DEMO USER</span><Badge tone="orange">Demo Mode</Badge></div>}
          {mode === 'demo' && db.staff.map(s => (
            <button key={s.id} onClick={() => { login(s.id); setOpen(false); }} className={cx('w-full flex items-center gap-3 p-2 rounded-lg hover:bg-tint text-left', s.id === staff.id && 'bg-tint')}>
              <Avatar name={s.name} size={32} /><div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{s.name}</div><div className="text-xs text-mute">{s.role}</div></div>
              {s.id === staff.id && <ShieldCheck size={16} className="text-ok" />}
            </button>
          ))}
          <button onClick={logout} className="w-full flex items-center gap-2 p-2 mt-1 rounded-lg hover:bg-tint text-sm text-bad border-t border-line"><LogOut size={16} />Logout</button>
        </div>
      )}
    </div>
  );
}

const TITLES: Record<string, string> = Object.fromEntries(NAV.map(n => [n.to, n.label]));
function useCrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean).slice(1);
  const crumbs: { label: string; to: string }[] = [{ label: 'Home', to: '/admin' }];
  let acc = '/admin';
  parts.forEach(p => { acc += '/' + p; crumbs.push({ label: TITLES[acc] ?? CATEGORY_LABEL[p as Category] ?? (p === 'new' ? (crumbs[crumbs.length - 1].label === 'Enrollments' ? 'New Enrollment' : 'New') : p.toUpperCase() === p ? p : p.charAt(0).toUpperCase() + p.slice(1)), to: acc }); });
  return crumbs;
}

export function InstallModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Install on iPhone / iPad" size="sm" onClose={onClose} footer={<Button onClick={onClose}>Got it</Button>}>
      <ol className="space-y-4 text-sm">
        <li className="flex gap-3"><span className="w-7 h-7 rounded-full bg-tint text-brand font-bold flex items-center justify-center shrink-0">1</span><span>Open this app in <b>Safari</b> (not Chrome).</span></li>
        <li className="flex gap-3"><span className="w-7 h-7 rounded-full bg-tint text-brand font-bold flex items-center justify-center shrink-0">2</span><span>Tap the <b>Share</b> button <Share size={14} className="inline -mt-1" /> in the toolbar.</span></li>
        <li className="flex gap-3"><span className="w-7 h-7 rounded-full bg-tint text-brand font-bold flex items-center justify-center shrink-0">3</span><span>Choose <b>Add to Home Screen</b> <PlusSquare size={14} className="inline -mt-1" />, then tap <b>Add</b>.</span></li>
      </ol>
    </Modal>
  );
}

export default function AppLayout() {
  const { staff, mode, saving, branch } = useApp();
  const [drawer, setDrawer] = useState(false);
  const [pinned, setPinned] = useState(() => { try { return localStorage.getItem('na-sidebar-pinned') !== '0'; } catch { return true; } });
  const [hover, setHover] = useState(false);
  const togglePin = () => setPinned(p => { const n = !p; try { localStorage.setItem('na-sidebar-pinned', n ? '1' : '0'); } catch { /* ignore */ } return n; });
  const expanded = pinned || hover;
  const mainRef = useRef<HTMLElement>(null);
  // On phones, tables render as cards: copy each column heading onto its cells (used by CSS ::before).
  useEffect(() => {
    const el = mainRef.current; if (!el) return; let raf = 0;
    const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      el.querySelectorAll('table').forEach(t => {
        const heads = [...t.querySelectorAll('thead th')].map(h => h.textContent?.trim() ?? ''); if (!heads.length) return;
        t.classList.add('rtable');
        t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (td.getAttribute('data-label') !== (heads[i] ?? '')) td.setAttribute('data-label', heads[i] ?? ''); }));
      });
    }); };
    run(); const mo = new MutationObserver(run); mo.observe(el, { childList: true, subtree: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const [iosHelp, setIosHelp] = useState(false);
  const online = useOnline(); const inst = useInstall();
  const { pathname } = useLocation(); const crumbs = useCrumbs();
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [pathname]);
  const title = crumbs[crumbs.length - 1].label === 'Home' ? 'Dashboard' : crumbs[crumbs.length - 1].label;
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  if (!staff) return null;
  return (
    <div className="h-full flex bg-bg">
      <aside className="hidden lg:block shrink-0 no-print transition-[width] duration-200" style={{ width: pinned ? 240 : 64 }}>
        <div className={cx('fixed inset-y-0 z-40 transition-[width,box-shadow] duration-200', !pinned && hover && 'shadow-2xl')} style={{ width: expanded ? 240 : 64 }}
          onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
          <SidebarContent compact={!expanded} pinned={pinned} onTogglePin={togglePin} />
        </div>
      </aside>
      {drawer && <MobileMenu onClose={() => setDrawer(false)} />}
      <div className="flex-1 min-w-0 flex flex-col paper">
        <header className="sticky top-0 z-30 bg-card/95 backdrop-blur border-b border-line pt-safe no-print">
          <div className="px-3 sm:px-6 h-14 sm:h-16 flex items-center gap-2 sm:gap-4">
            <button onClick={() => setDrawer(true)} className="lg:hidden w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-xl bg-tint text-navy dark:text-ink active:scale-95 transition" aria-label="Open menu"><Menu size={20} strokeWidth={2.2} /></button>
            <button onClick={togglePin} className="hidden lg:inline-flex p-2 -ml-1 rounded-lg text-mute hover:bg-tint" title={pinned ? 'Collapse sidebar' : 'Lock sidebar open'} aria-label="Toggle sidebar">{pinned ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}</button>
            <div className="hidden sm:block min-w-0 shrink-0 max-w-56">
              <div className="font-display font-bold text-lg leading-tight truncate">{title}</div>
              <nav className="flex items-center text-[11px] text-mute gap-0.5 truncate">{crumbs.map((c, i) => <span key={c.to} className="flex items-center gap-0.5">{i > 0 && <ChevronRight size={10} />}<Link to={c.to} className="hover:text-brand">{c.label}</Link></span>)}</nav>
            </div>
            <div className="sm:hidden flex-1 min-w-0 leading-tight"><div className="font-display font-bold text-[17px] truncate">{title}</div><div className="flex items-center gap-1.5 text-[11px] text-mute min-w-0"><span className={cx("w-1.5 h-1.5 rounded-full shrink-0", mode === "cloud" ? (saving ? "bg-warn" : "bg-ok") : "bg-warn")} /><span className="truncate">{branch.name} · {mode === "cloud" ? (saving ? "Saving…" : "Live") : "Demo"}</span></div></div>
            <div className="hidden sm:flex flex-1"><GlobalSearch /></div>
            <div className="flex items-center gap-1 sm:gap-2 sm:ml-auto shrink-0">
              <span className="hidden xl:block text-xs text-mute mr-1">{today}</span>
              <Badge tone="blue" className="hidden sm:inline-flex max-w-[28vw] truncate">{branch.name}</Badge>
              {mode === 'cloud' ? <Badge tone={saving ? 'orange' : 'green'} className="hidden sm:inline-flex">{saving ? 'Saving…' : 'Live · Synced'}</Badge> : <Badge tone="orange" className="hidden sm:inline-flex">Demo Mode</Badge>}
              {!inst.installed && (inst.canInstall || inst.isIOS) && (
                <Button size="sm" variant="secondary" className="max-sm:w-9 max-sm:h-9 max-sm:px-0" icon={<Download size={16} />} onClick={() => (inst.canInstall ? inst.install() : setIosHelp(true))}><span className="hidden sm:inline">Install App</span></Button>
              )}
              <Notifications /><ProfileMenu />
            </div>
          </div>
          <div className="sm:hidden px-3 pb-2.5"><GlobalSearch /></div>
          {!online && <div className="bg-warn/15 text-[#9a6210] text-xs px-4 py-1.5 flex items-center gap-2 justify-center"><WifiOff size={14} />You're offline — the app keeps working with locally saved demo data.</div>}
        </header>
        <main ref={mainRef} className="flex-1 min-w-0 pl-safe pr-safe"><div className="fade-in max-w-[1600px] mx-auto p-3 sm:p-6 pb-24 lg:pb-6"><Outlet /></div></main>
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t border-line no-print" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Main">
          <div className="grid grid-cols-5 h-14">
            {[{ to: '/admin', l: 'Home', i: LayoutDashboard, end: true }, { to: '/admin/desks', l: 'Desks', i: Armchair }, { to: '/admin/students', l: 'Students', i: Users }, { to: '/admin/payments', l: 'Payments', i: Wallet }].map(n => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors', isActive ? 'text-brand font-semibold' : 'text-mute')}>
                {({ isActive }) => (<><span className={cx('inline-flex items-center justify-center w-12 h-7 rounded-full transition-colors', isActive && 'bg-brand/12')}><n.i size={20} strokeWidth={isActive ? 2.4 : 2} /></span>{n.l}</>)}
              </NavLink>))}
            <button onClick={() => setDrawer(true)} className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-mute" aria-label="More menu"><span className="inline-flex items-center justify-center w-12 h-7 rounded-full"><Grid2x2 size={20} /></span>More</button>
          </div>
        </nav>
      </div>
      {iosHelp && <InstallModal onClose={() => setIosHelp(false)} />}
    </div>
  );
}






