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
      <label className="block"><span className="block text-xs font-bold tracking-wide text-navy dark:text-ink/90">Email</span>
        <span className="group mt-1.5 flex items-stretch h-12 rounded-xl overflow-hidden border-2 border-[#8FA3C7] hover:border-[#6F87B5] dark:border-[#3d507a] bg-white dark:bg-bg shadow-[inset_0_1px_2px_rgba(20,40,75,.08)] transition focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/20"><span aria-hidden="true" className="w-11 shrink-0 inline-flex items-center justify-center bg-[#E6EDFA] dark:bg-[#1d2c4f] border-r-2 border-[#C9D5EC] dark:border-[#2a3b63] text-navy/70 dark:text-mute group-focus-within:bg-brand group-focus-within:border-brand group-focus-within:text-white transition-colors"><Mail size={17} /></span>
          <input className="min-w-0 flex-1 bg-transparent px-3.5 text-[15px] text-ink placeholder:text-mute/60 outline-none [&::-ms-reveal]:hidden [&::-ms-clear]:hidden" type="email" autoComplete="username" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></span></label>
      <label className="block"><span className="block text-xs font-bold tracking-wide text-navy dark:text-ink/90">Password</span>
        <span className="group mt-1.5 flex items-stretch h-12 rounded-xl overflow-hidden border-2 border-[#8FA3C7] hover:border-[#6F87B5] dark:border-[#3d507a] bg-white dark:bg-bg shadow-[inset_0_1px_2px_rgba(20,40,75,.08)] transition focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/20"><span aria-hidden="true" className="w-11 shrink-0 inline-flex items-center justify-center bg-[#E6EDFA] dark:bg-[#1d2c4f] border-r-2 border-[#C9D5EC] dark:border-[#2a3b63] text-navy/70 dark:text-mute group-focus-within:bg-brand group-focus-within:border-brand group-focus-within:text-white transition-colors"><Lock size={17} /></span>
          <input className="min-w-0 flex-1 bg-transparent px-3.5 text-[15px] text-ink placeholder:text-mute/60 outline-none [&::-ms-reveal]:hidden [&::-ms-clear]:hidden" type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} placeholder="••••••••" />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="w-11 shrink-0 inline-flex items-center justify-center text-mute hover:text-brand transition-colors">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
      {err && <div role="alert" className="text-sm font-medium text-[#b93838] dark:text-[#f27a7a] bg-bad/10 border border-bad/30 rounded-xl px-3.5 py-2.5">{err}</div>}
      <button disabled={busy} className="w-full h-12 rounded-xl bg-brand hover:bg-[#2c58b3] active:bg-navy-2 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-brand/25 transition inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-60 disabled:pointer-events-none">{busy && <Loader2 size={16} className="animate-spin" />}{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}

export default function LoginPage() {
  const { db, staff, cloudAvailable } = useApp();
  if (staff) return <Navigate to="/admin" replace />;
  const inst = db.settings.institution;
  return (
    <div className="relative min-h-full flex flex-col overflow-hidden bg-[#14284B] bg-[radial-gradient(90%_70%_at_85%_0%,#3767C8_0%,transparent_60%),linear-gradient(160deg,#14284B_0%,#203C68_55%,#0f1f3a_100%)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(rgba(255,255,255,.12)_1px,transparent_1px)] [background-size:22px_22px]" />
      <div className="relative flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="inline-flex rounded-2xl ring-4 ring-white/20 shadow-xl shadow-black/30 mb-3.5"><Logo onDark size={80} /></div>
            <h1 className="font-mrd text-3xl leading-snug text-white">{inst.nameMr}</h1>
            <p className="text-[11px] font-medium tracking-[.25em] uppercase text-blue-100/80 mt-1.5">{inst.name}</p>
            <span className="gold-rule mx-auto mt-2.5" />
          </div>

          <div className="rounded-[1.375rem] p-[3px] bg-gradient-to-br from-[#E99A32] via-[#3767C8] to-[#159B68] shadow-2xl shadow-black/40">
          <div className="relative bg-card rounded-[1.125rem] p-6 sm:p-7">
            <h2 className="text-lg font-semibold text-navy dark:text-ink text-center">Sign in</h2>
            {cloudAvailable ? (<>
              <p className="text-xs text-mute text-center mt-1.5 mb-6">Staff login — use the email and password given by your admin</p>
              <CloudLogin />
            </>) : <p className="text-sm text-bad text-center mt-3">Login is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and redeploy.</p>}
          </div>
          </div>

          <InstallPrompt className="mt-4" />
          <p className="text-center text-xs leading-relaxed text-blue-100/80 mt-5 px-2">Secure staff login · you will be signed out automatically after 15 minutes of inactivity on a computer</p>
          <p className="text-center text-[11px] font-medium text-blue-100/60 mt-1.5 tracking-wide">{inst.tagline}</p>
        </div>
      </div>
    </div>
  );
}
