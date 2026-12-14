import { useEffect, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { initials } from '../utils/format';

export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
const VAR: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-[#2c58b3] shadow-sm',
  secondary: 'bg-card text-ink border border-line hover:bg-tint',
  ghost: 'text-mute hover:bg-tint hover:text-ink',
  danger: 'bg-bad text-white hover:bg-[#c23e3e]',
  success: 'bg-ok text-white hover:bg-[#118557]',
};
export function Button({ variant = 'primary', size = 'md', icon, className, children, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: ReactNode }) {
  return (
    <button {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-lg font-medium transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
      size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm', VAR[variant], className)}>
      {icon}{children}
    </button>
  );
}

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('card', className)}>{children}</div>;
}

const TONE = {
  green: 'bg-ok/10 text-ok', blue: 'bg-brand/10 text-brand', orange: 'bg-warn/15 text-[#b87414]', red: 'bg-bad/10 text-bad', gray: 'bg-mute/10 text-mute', navy: 'bg-navy text-white',
};
export type Tone = keyof typeof TONE;
export const Badge = ({ tone = 'gray', children, className }: { tone?: Tone; children: ReactNode; className?: string }) =>
  <span className={cx('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap', TONE[tone], className)}>{children}</span>;

export function Modal({ title, onClose, children, footer, size = 'md' }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  const w = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-navy/50 backdrop-blur-[2px] no-print" onClick={onClose} />
      <div className={cx('relative bg-card w-full max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl sheet', w)}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line no-print">
          <h3 className="font-semibold text-base text-ink min-w-0 truncate">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-mute hover:bg-tint"><X size={18} /></button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-line flex flex-wrap justify-end gap-2 pb-safe no-print">{footer}</div>}
      </div>
    </div>, document.body);
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }:
  { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} size="sm" onClose={onClose} footer={<>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button></>}>
      <div className="flex gap-3"><AlertTriangle className={danger ? 'text-bad shrink-0' : 'text-warn shrink-0'} /><div className="text-sm text-mute">{message}</div></div>
    </Modal>
  );
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="block text-xs font-medium text-mute mb-1">{label}</span>
      {children}
      {error ? <span className="block text-xs text-bad mt-1">{error}</span> : hint ? <span className="block text-[11px] text-mute mt-1">{hint}</span> : null}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx('input', p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx('input pr-8', p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cx('input', p.className)} />;

const COLORS = ['#3767C8', '#159B68', '#E99A32', '#8A5CC8', '#D94C4C', '#2A9AB8', '#203C68'];
export function Avatar({ name, photo, size = 36, className }: { name: string; photo?: string; size?: number; className?: string }) {
  const c = COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLORS.length];
  return photo
    ? <img src={photo} alt={name} width={size} height={size} style={{ width: size, height: size }} className={cx('rounded-full object-cover shrink-0', className)} />
    : <span style={{ width: size, height: size, background: c, fontSize: size * 0.38 }} className={cx('rounded-full text-white font-semibold inline-flex items-center justify-center shrink-0', className)}>{initials(name)}</span>;
}

export function StatCard({ label, value, icon, tone = 'blue', sub }: { label: string; value: ReactNode; icon: ReactNode; tone?: 'blue' | 'green' | 'orange' | 'red' | 'navy'; sub?: ReactNode }) {
  const t = { blue: ['bg-brand/10 text-brand', 'bg-brand'], green: ['bg-ok/10 text-ok', 'bg-ok'], orange: ['bg-warn/15 text-warn', 'bg-warn'], red: ['bg-bad/10 text-bad', 'bg-bad'], navy: ['bg-navy/10 text-navy dark:text-brand', 'bg-navy'] }[tone];
  return (
    <Card className="relative overflow-hidden p-2.5 pl-3.5 sm:p-4 sm:pl-5 flex items-center gap-2 sm:gap-3 min-w-0">
      <span className={cx('absolute left-0 top-0 bottom-0 w-1.5', t[1])} />
      <div className="min-w-0 flex-1"><div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-mute truncate">{label}</div><div className="text-xl sm:text-2xl font-display font-bold leading-tight truncate">{value}</div>{sub && <div className="text-[11px] text-mute truncate">{sub}</div>}</div>
      <span className={cx('hidden min-[420px]:inline-flex w-8 h-8 sm:w-10 sm:h-10 rounded-lg items-center justify-center shrink-0', t[0])}>{icon}</span>
    </Card>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-3 sm:mb-5">
      <div className="min-w-0"><h1 className="hidden sm:block text-3xl font-display font-bold text-ink">{title}</h1><span className="gold-rule max-sm:!hidden" />{subtitle && <p className="text-[13px] sm:text-sm text-mute sm:mt-2 leading-snug">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)} className={cx('px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition', value === t.id ? 'border-brand text-brand' : 'border-transparent text-mute hover:text-ink')}>{t.label}</button>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="py-12 px-4 text-center">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-tint text-brand inline-flex items-center justify-center mb-3">{icon ?? <Info size={22} />}</div>
      <div className="font-semibold">{title}</div>{text && <p className="text-sm text-mute mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export const Spinner = ({ label = 'Loading…' }: { label?: string }) =>
  <div className="py-20 flex flex-col items-center gap-2 text-mute text-sm"><Loader2 className="animate-spin text-brand" />{label}</div>;

export function Toaster() {
  const { toasts } = useApp();
  return createPortal(
    <div className="fixed z-[80] top-3 right-3 left-3 sm:left-auto sm:w-96 flex flex-col gap-2 pt-safe no-print pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className="fade-in pointer-events-auto flex gap-2 items-start bg-card border border-line shadow-lg rounded-xl p-3 text-sm">
          {t.kind === 'ok' ? <CheckCircle2 size={18} className="text-ok shrink-0 mt-0.5" /> : t.kind === 'err' ? <XCircle size={18} className="text-bad shrink-0 mt-0.5" /> : <Info size={18} className="text-brand shrink-0 mt-0.5" />}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>, document.body);
}

export function TableCard({ children }: { children: ReactNode }) {
  return <Card className="overflow-hidden"><div className="overflow-x-auto">{children}</div></Card>;
}
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-line text-sm text-mute">
      <span>Page {page} of {pages}</span>
      <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button></div>
    </div>
  );
}

