import type { Category, Slot } from '../types';

/** Money is stored as integer paise. */
export const toPaise = (rupees: number | string): number => Math.round(Number(rupees || 0) * 100);
export const inr = (paise: number): string =>
  '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const todayStr = (): string => dstr(new Date());
export const dstr = (d: Date): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const parseD = (s: string): Date => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number): string => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
export const addMonths = (s: string, n: number): string => {
  const d = parseD(s); const day = d.getDate(); d.setMonth(d.getMonth() + n);
  if (d.getDate() !== day) d.setDate(0);
  d.setDate(d.getDate() - 1); return dstr(d);
};
export const fmtDate = (s?: string): string => s ? parseD(s.slice(0, 10)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const fmtDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const monthKey = (s: string): string => s.slice(0, 7);
export const monthLabel = (k: string): string => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
export const daysBetween = (a: string, b: string): number => Math.round((parseD(b).getTime() - parseD(a).getTime()) / 86400000);

export const CATEGORY_LABEL: Record<Category, string> = { general: 'General', mpsc: 'MPSC', girls: 'Girls' };
export const CATEGORY_PREFIX: Record<Category, string> = { general: 'G', mpsc: 'M', girls: 'F' };
/** Category label of an enrollment; students admitted without a desk have none yet. */
export const enrCategory = (e: { deskId: string; category: Category }): string => (e.deskId ? CATEGORY_LABEL[e.category] : 'Without desk');
/** Two shifts only: Morning and Night (no clock times shown). 'full' is kept only for older records. */
export const SLOT_NAME: Record<Slot, string> = { morning: 'Morning', evening: 'Night', full: 'Full Day' };
export const SLOT_LABEL: Record<Slot, string> = SLOT_NAME;
export const SHIFTS: Slot[] = ['morning', 'evening'];
export const slotsConflict = (a: Slot, b: Slot): boolean => a === 'full' || b === 'full' || a === b;
export const initials = (n: string): string => n.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export const uid = (p: string): string => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const isMobile = (v: string): boolean => /^[6-9]\d{9}$/.test(v);

/** First day of the month n months before the given date (n may be 0). */
export const monthsAgo = (s: string, n: number): string => { const d = parseD(s.slice(0, 8) + '01'); d.setMonth(d.getMonth() - n); return dstr(d); };
