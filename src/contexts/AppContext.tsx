import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setFeeConfig } from '../utils/fees';
import type { Branch, DB, Staff } from '../types';
import { DB_VERSION, makeSeed } from '../services/demo/seed';
import { deskInfoMap, type DeskInfo } from '../services/demo/selectors';
import { logEvent, type Result } from '../services/demo/repository';
import { cloudEnabled, supabase } from '../services/supabase/client';
import { DEMO_DB_KEY } from '../services/photoLinks';
import { createBranch, createStaffUser, setStaffPassword, loadBranches, loadDb, persist, readDark, saveDark } from '../services/supabase/api';

const BRANCH_KEY = 'na-branch';
const DEMO_BRANCH: Branch = { id: 'demo', name: 'Shakha 2', key: '', layout: 'plan107' };

const KEY = DEMO_DB_KEY;
const SESSION = 'na-demo-staff';

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw) as DB; if (d.version === DB_VERSION) return { ...d, staff: d.staff.map(s => (s.name === 'Third Staff Member' ? { ...s, name: 'Lucky Pardeshi' } : s)), students: d.students.map(s => ({ ...s, education: s.education ?? '', aadhaar: s.aadhaar ?? '' })) }; }
  } catch { /* fall through to seed */ }
  return makeSeed();
}
export interface Toast { id: number; kind: 'ok' | 'err' | 'info'; msg: string; }
export type Mode = 'demo' | 'cloud';
const MODE_KEY = 'na-mode';
/** Automatic sign-out after this much inactivity (desktop only – phones/tablets stay signed in). */
const IDLE_MS = 15 * 60 * 1000;
const ACTIVE_KEY = 'na-last-active';
const isDesktop = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const initialMode = (): Mode => {
  if (!cloudEnabled) return 'demo';
  return 'cloud'; // the live system always uses the real login; demo mode only exists when Supabase is not configured
};
const emptyDb = (): DB => { const seed = makeSeed(); return { ...seed, staff: [], desks: [], students: [], enrollments: [], payments: [], reservations: [], expenses: [], logs: [], settings: { ...seed.settings, dark: readDark() } }; };

interface Ctx {
  db: DB; staff?: Staff; deskMap: Map<string, DeskInfo>;
  /** 'demo' = sample data in this browser; 'cloud' = real Supabase backend. */
  mode: Mode; cloudAvailable: boolean; switchMode: (m: Mode) => void;
  /** Shakha (branch) support – every Shakha has its own separate data. */
  branches: Branch[]; branch: Branch; switchBranch: (id: string) => Promise<void>;
  addBranch: (name: string, general: number, mpsc: number, girls: number) => Promise<string | null>;
  /** false while the cloud session / data is still loading */
  ready: boolean; saving: boolean;
  /** Fetch the latest data now (live mode) – e.g. after a student uploaded a photo from the phone. */
  reload: () => Promise<void>;
  login: (id: string) => void; logout: () => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  /** Super Admin: create a staff login / reset a password. Resolve to an error message or null. */
  addStaffUser: (email: string, password: string, name: string, role: string) => Promise<string | null>;
  resetStaffPassword: (id: string, password: string) => Promise<string | null>;
  /** Run a repository mutation as the current staff member. Returns undefined (and toasts) on validation error. */
  act: <T>(fn: (db: DB, by: string) => Result<T>, successMsg?: string) => T | undefined;
  resetDemo: (empty?: boolean) => void;
  toasts: Toast[]; toast: (kind: Toast['kind'], msg: string) => void;
}
const AppCtx = createContext<Ctx>(null!);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode] = useState<Mode>(initialMode);
  const cloud = mode === 'cloud';
  const [db, setDb] = useState<DB>(() => (cloud ? emptyDb() : load()));
  setFeeConfig(db.settings.fees); // every screen charges from the fee table saved in Settings
  const dbRef = useRef(db);
  const [staffId, setStaffId] = useState<string | null>(() => { if (cloud) return null; try { return localStorage.getItem(SESSION); } catch { return null; } });
  const [ready, setReady] = useState(!cloud);
  const [pending, setPending] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const staffIdRef = useRef(staffId); staffIdRef.current = staffId;
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pendingRef = useRef(0);
  const ver = useRef(0);
  const [branches, setBranches] = useState<Branch[]>(cloud ? [] : [DEMO_BRANCH]);
  const branchRef = useRef<Branch>(DEMO_BRANCH);
  const [branchId, setBranchId] = useState<string>(DEMO_BRANCH.id);
  const branch = branches.find(b => b.id === branchId) ?? branches[0] ?? DEMO_BRANCH;
  const pickBranch = useCallback((list: Branch[], want?: string): Branch => {
    let saved: string | null = null; try { saved = localStorage.getItem(BRANCH_KEY); } catch { /* ignore */ }
    const b = list.find(x => x.id === (want ?? saved)) ?? list[0];
    branchRef.current = b; setBranchId(b.id); try { localStorage.setItem(BRANCH_KEY, b.id); } catch { /* ignore */ }
    return b;
  }, []);

  useEffect(() => {
    if (cloud) saveDark(db.settings.dark); else { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full or blocked */ } }
    document.documentElement.classList.toggle('dark', db.settings.dark);
  }, [db, cloud]);

  const toast = useCallback((kind: Toast['kind'], msg: string) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, kind, msg }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200);
  }, []);

  // ---------- cloud: auth + data ----------
  const applyServer = useCallback((d: DB) => { dbRef.current = d; setDb(d); }, []);
  const refresh = useCallback(async (force = false) => {
    if (!cloud || !staffIdRef.current) return;
    const v = ver.current;
    try {
      const b = branchRef.current;
      const d = await loadDb(b);
      if (b !== branchRef.current) return; // user switched Shakha meanwhile
      if (!force && (pendingRef.current > 0 || ver.current !== v)) return; // newer local edits win
      applyServer(d);
    } catch (e) { if (force) toast('err', (e as Error).message); }
  }, [cloud, applyServer, toast]);

  const bootstrap = useCallback(async (userId: string | null) => {
    if (!supabase) return;
    if (!userId) { staffIdRef.current = null; setStaffId(null); applyServer(emptyDb()); setReady(true); return; }
    setReady(false);
    try {
      const list = await loadBranches();
      if (!list.length) throw new Error('No Shakha found. Run the latest supabase/schema.sql in the Supabase SQL Editor.');
      setBranches(list);
      const d = await loadDb(pickBranch(list));
      const me = d.staff.find(x => x.id === userId);
      if (!me || me.active === false) {
        await supabase.auth.signOut();
        toast('err', me ? 'Your account is waiting for approval by the Super Admin.' : 'No staff profile found for this account.');
        staffIdRef.current = null; setStaffId(null); applyServer(emptyDb());
      } else { staffIdRef.current = userId; applyServer({ ...d, staff: d.staff.filter(x => x.active !== false || x.id === userId || me.role === 'Super Admin') }); setStaffId(userId); }
    } catch (e) { toast('err', (e as Error).message); staffIdRef.current = null; setStaffId(null); }
    setReady(true);
  }, [applyServer, toast, pickBranch]);

  useEffect(() => {
    if (!cloud || !supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) void bootstrap(data.session?.user.id ?? null); });
    const { data: sub } = supabase.auth.onAuthStateChange((ev, session) => {
      if (ev === 'SIGNED_OUT') setTimeout(() => void bootstrap(null), 0);
      else if (ev === 'SIGNED_IN' && session && session.user.id !== staffIdRef.current) setTimeout(() => void bootstrap(session.user.id), 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [cloud, bootstrap]);

  // live updates from other staff + refresh when the tab/app comes back
  useEffect(() => {
    if (!cloud || !supabase || !staffId) return;
    let t: ReturnType<typeof setTimeout>;
    const soon = () => { clearTimeout(t); t = setTimeout(() => void refresh(), 700); };
    const ch = supabase.channel('na-live').on('postgres_changes', { event: '*', schema: 'public' }, soon).subscribe();
    const vis = () => { if (document.visibilityState === 'visible') soon(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('online', soon);
    // if this login was revoked elsewhere (password changed), sign out here too
    const alive = async () => {
      const { error } = await supabase!.auth.getUser();
      const st = (error as { status?: number } | null)?.status;
      if (error && (st === 401 || st === 403)) { toast('info', 'You were signed out because the password was changed.'); await supabase!.auth.signOut({ scope: 'local' }); }
    };
    const vis2 = () => { if (document.visibilityState === 'visible') void alive(); };
    document.addEventListener('visibilitychange', vis2);
    const iv = setInterval(() => { soon(); void alive(); }, 60000);
    return () => { clearTimeout(t); clearInterval(iv); document.removeEventListener('visibilitychange', vis2); void supabase!.removeChannel(ch); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', soon); };
  }, [cloud, staffId, refresh, toast]);

  // demo mode: another tab of this browser changed the data (e.g. a photo uploaded through the QR page)
  useEffect(() => {
    if (cloud) return;
    const h = (e: StorageEvent) => { if (e.key === KEY && e.newValue) { const d = load(); dbRef.current = d; setDb(d); } };
    window.addEventListener('storage', h);
    return () => window.removeEventListener('storage', h);
  }, [cloud]);
  const reload = useCallback(() => refresh(true), [refresh]);

  const staff = db.staff.find(s => s.id === staffId);
  const justSignedIn = useRef(false);
  const login = useCallback((id: string) => { if (cloud) return; setStaffId(id); try { localStorage.setItem(SESSION, id); } catch { /* ignore */ } }, [cloud]);
  const signOutCloud = useCallback(async (action: string, desc: string) => {
    try {
      const by = staffIdRef.current;
      if (by) { const prev = dbRef.current; const r = logEvent(prev, by, action, desc); dbRef.current = r.db; setDb(r.db); await queue.current; await persist(prev, r.db, branchRef.current); }
    } catch { /* never block sign-out on a logging problem */ }
    await supabase?.auth.signOut();
  }, []);
  const logout = useCallback(() => {
    if (cloud) { void signOutCloud('Signed Out', `${dbRef.current.staff.find(s => s.id === staffIdRef.current)?.name ?? 'User'} signed out`); return; }
    setStaffId(null); try { localStorage.removeItem(SESSION); } catch { /* ignore */ }
  }, [cloud, signOutCloud]);
  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return 'Cloud login is not configured.';
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (!error) { justSignedIn.current = true; try { localStorage.setItem(ACTIVE_KEY, String(Date.now())); } catch { /* ignore */ } }
    return error ? (/invalid login/i.test(error.message) ? 'Wrong email or password.' : error.message) : null;
  }, []);
  const addStaffUser = useCallback(async (email: string, password: string, name: string, role: string) => {
    try { await createStaffUser(email, password, name, role); await refresh(true); return null; } catch (e) { return (e as Error).message; }
  }, [refresh]);
  const resetStaffPassword = useCallback(async (id: string, password: string) => {
    try { await setStaffPassword(id, password); return null; } catch (e) { return (e as Error).message; }
  }, []);
  const switchMode = useCallback((m: Mode) => { try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ } window.location.href = '/login'; }, []);

  // activity log: record every real sign-in (not page reloads)
  useEffect(() => {
    if (!cloud || !staffId || !justSignedIn.current) return;
    justSignedIn.current = false;
    const me = dbRef.current.staff.find(s => s.id === staffId);
    const r = logEvent(dbRef.current, staffId, 'Signed In', `${me?.name ?? 'User'} signed in`);
    const prev = dbRef.current; dbRef.current = r.db; setDb(r.db);
    queue.current = queue.current.then(() => persist(prev, r.db, branchRef.current)).catch(() => undefined);
  }, [cloud, staffId]);

  // automatic sign-out after 15 minutes without use — desktop only
  useEffect(() => {
    if (!cloud || !staffId || !isDesktop()) return;
    const mark = () => { try { localStorage.setItem(ACTIVE_KEY, String(Date.now())); } catch { /* ignore */ } };
    let last = 0;
    const onAct = () => { const n = Date.now(); if (n - last > 5000) { last = n; mark(); } };
    const last0 = Number(localStorage.getItem(ACTIVE_KEY) || 0);
    const idleFor = () => Date.now() - Number(localStorage.getItem(ACTIVE_KEY) || Date.now());
    const check = () => {
      if (idleFor() >= IDLE_MS) { toast('info', 'Signed out automatically after 15 minutes of inactivity.'); void signOutCloud('Auto Sign-out', `${dbRef.current.staff.find(s => s.id === staffIdRef.current)?.name ?? 'User'} was signed out after 15 minutes of inactivity`); }
    };
    if (!last0) mark();
    check();
    const evs = ['mousemove', 'mousedown', 'keydown', 'wheel', 'scroll', 'touchstart', 'click'] as const;
    evs.forEach(e => window.addEventListener(e, onAct, { passive: true }));
    const iv = setInterval(check, 20000);
    const vis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', vis);
    return () => { evs.forEach(e => window.removeEventListener(e, onAct)); clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, [cloud, staffId, toast, signOutCloud]);

  const act = useCallback(<T,>(fn: (db: DB, by: string) => Result<T>, successMsg?: string): T | undefined => {
    if (!staffId) { toast('err', 'Please sign in first.'); return undefined; }
    try {
      const prev = dbRef.current;
      const r = fn(prev, staffId);
      dbRef.current = r.db; setDb(r.db); ver.current++;
      if (cloud) {
        const b = branchRef.current;
        pendingRef.current++; setPending(pendingRef.current);
        queue.current = queue.current.then(() => persist(prev, r.db, b)).then(
          () => { if (successMsg) toast('ok', successMsg); },
          async (e: Error) => { toast('err', 'Not saved: ' + e.message); try { const d = await loadDb(b); if (b === branchRef.current) applyServer(d); } catch { /* offline */ } },
        ).finally(() => { pendingRef.current--; setPending(pendingRef.current); });
      } else if (successMsg) toast('ok', successMsg);
      return r.result;
    } catch (e) { toast('err', (e as Error).message); return undefined; }
  }, [staffId, toast, cloud, applyServer]);

  const resetDemo = useCallback((empty?: boolean) => {
    if (cloud) { toast('err', 'Reset is only available in demo mode.'); return; }
    const seed = makeSeed();
    const s: DB = empty ? { ...seed, students: [], enrollments: [], payments: [], reservations: [], expenses: [], logs: [], desks: seed.desks.map(d => ({ ...d, maintenance: false })) } : seed;
    dbRef.current = s; setDb(s); toast('ok', empty ? 'All records cleared. Staff, desks and settings kept.' : 'Default demo data restored.');
  }, [toast, cloud]);

  const switchBranch = useCallback(async (id: string) => {
    if (!cloud || id === branchRef.current.id) return;
    const target = branches.find(b => b.id === id); if (!target) return;
    try {
      await queue.current;                    // finish saving the current Shakha first
      const d = await loadDb(target);
      pickBranch(branches, id); ver.current++;
      applyServer({ ...d, staff: d.staff.filter(x => x.active !== false || x.id === staffIdRef.current || dbRef.current.staff.find(y => y.id === staffIdRef.current)?.role === 'Super Admin') });
    } catch (e) { toast('err', (e as Error).message); }
  }, [cloud, branches, pickBranch, applyServer, toast]);
  const addBranch = useCallback(async (name: string, general: number, mpsc: number, girls: number): Promise<string | null> => {
    if (!cloud) return 'Adding a Shakha is available in Live mode (after signing in with your real account).';
    try {
      await queue.current;
      const id = await createBranch(name.trim(), general, mpsc, girls);
      const list = await loadBranches(); setBranches(list);
      const target = list.find(b => b.id === id) ?? list[list.length - 1];
      const d = await loadDb(target);
      pickBranch(list, target.id); ver.current++; applyServer(d);
      toast('ok', `${target.name} created.`);
      return null;
    } catch (e) { return (e as Error).message; }
  }, [cloud, pickBranch, applyServer, toast]);

  const deskMap = useMemo(() => deskInfoMap(db), [db]);
  const value = useMemo(() => ({ db, staff, deskMap, mode, cloudAvailable: cloudEnabled, switchMode, branches, branch, switchBranch, addBranch, ready, saving: pending > 0, reload, login, logout, signIn, addStaffUser, resetStaffPassword, act, resetDemo, toasts, toast }),
    [db, staff, deskMap, mode, switchMode, branches, branch, switchBranch, addBranch, ready, pending, reload, login, logout, signIn, addStaffUser, resetStaffPassword, act, resetDemo, toasts, toast]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useOnline(): boolean {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true), b = () => setOn(false);
    window.addEventListener('online', a); window.addEventListener('offline', b);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b); };
  }, []);
  return on;
}

interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }>; }
export function useInstall() {
  const [ev, setEv] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEv(e as BIPEvent); };
    const i = () => { setInstalled(true); setEv(null); };
    window.addEventListener('beforeinstallprompt', h); window.addEventListener('appinstalled', i);
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', i); };
  }, []);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return { canInstall: !!ev, installed, isIOS, install: async () => { if (ev) { await ev.prompt(); setEv(null); } } };
}

