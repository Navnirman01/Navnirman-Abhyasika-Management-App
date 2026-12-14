import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { Logo } from '../components/Logo';
import InstallPrompt from '../components/InstallPrompt';

function CloudLogin() {
  const { signIn } = useApp();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (!email.trim() || !pw) { setErr('Enter your email and password.'); return; }
    setBusy(true); const m = await signIn(email, pw); setBusy(false);
    if (m) setErr(m);
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <label className="block"><span className="block text-xs font-semibold text-navy/85 dark:text-ink/90">Email</span>
        <span className="group relative block mt-1.5"><Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute group-focus-within:text-brand transition-colors" />
          <input className="w-full h-11 pl-9 pr-3.5 rounded-xl border border-slate-300 dark:border-[#344568] bg-bg dark:bg-bg/80 text-sm text-ink placeholder:text-mute/70 outline-none transition focus:bg-card focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-60" type="email" autoComplete="username" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></span></label>
      <label className="block"><span className="block text-xs font-semibold text-navy/85 dark:text-ink/90">Password</span>
        <span className="group relative block mt-1.5"><Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute group-focus-within:text-brand transition-colors" />
          <input className="w-full h-11 pl-9 pr-11 rounded-xl border border-slate-300 dark:border-[#344568] bg-bg dark:bg-bg/80 text-sm text-ink placeholder:text-mute/70 outline-none transition focus:bg-card focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-60" type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} placeholder="••••••••" />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-r-xl text-mute hover:text-ink transition-colors">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
      {err && <div role="alert" className="text-sm font-medium text-[#b93838] dark:text-[#f27a7a] bg-bad/10 border border-bad/30 rounded-xl px-3.5 py-2.5">{err}</div>}
      <button disabled={busy} className="w-full h-11 rounded-xl bg-brand hover:bg-[#2c58b3] active:bg-navy-2 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-brand/25 transition inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-60 disabled:pointer-events-none">{busy && <Loader2 size={16} className="animate-spin" />}{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}

export default function LoginPage() {
  const { db, staff, cloudAvailable } = useApp();
  if (staff) return <Navigate to="/admin" replace />;
  const inst = db.settings.institution;
  return (
    <div className="min-h-full flex flex-col bg-bg bg-gradient-to-br from-navy/[0.06] via-bg to-brand/[0.08] dark:from-navy/40 dark:via-bg dark:to-[#080d1a]">
      <div className="flex-1 paper flex flex-col items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="inline-flex rounded-full shadow-md shadow-navy/15 mb-3.5"><Logo size={72} /></div>
            <h1 className="font-mrd text-3xl leading-snug text-navy dark:text-ink">{inst.nameMr}</h1>
            <p className="text-[11px] font-medium tracking-[.25em] uppercase text-navy/65 dark:text-mute mt-1.5">{inst.name}</p>
            <span className="gold-rule mx-auto mt-2.5" />
          </div>

          <div className="relative overflow-hidden bg-card border border-[#C8D3E6] dark:border-line rounded-2xl shadow-lg shadow-navy/10 dark:shadow-black/40 p-6">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-navy via-brand to-navy-2" />
            <h2 className="text-lg font-semibold text-navy dark:text-ink text-center">Sign in</h2>
            {cloudAvailable ? (<>
              <p className="text-xs text-mute text-center mt-1 mb-5">Staff login — use the email and password given by your admin</p>
              <CloudLogin />
            </>) : <p className="text-sm text-bad text-center mt-3">Login is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and redeploy.</p>}
          </div>

          <InstallPrompt className="mt-4" />
          <p className="text-center text-xs leading-relaxed text-ink/70 dark:text-mute mt-5 px-2">Secure staff login · you will be signed out automatically after 15 minutes of inactivity on a computer</p>
          <p className="text-center text-[11px] font-medium text-mute mt-1.5 tracking-wide">{inst.tagline}</p>
        </div>
      </div>
    </div>
  );
}
