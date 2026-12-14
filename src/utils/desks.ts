import type { Category, Desk, Settings } from '../types';
import { CATEGORY_PREFIX } from './format';

export const CATEGORIES: Category[] = ['general', 'mpsc', 'girls'];
/** Seat numbers follow the floor plan: General 1–50, MPSC 51–84, Girls 85–107. */
export const SEAT_BASE: Record<Category, number> = { general: 0, mpsc: 50, girls: 84 };
export const seatNo = (c: Category, n: number): number => SEAT_BASE[c] + n;
export const deskId = (c: Category, n: number): string => CATEGORY_PREFIX[c] + String(seatNo(c, n)).padStart(3, '0');
export const sectionSize = (count: number, sections: number): number => Math.ceil(count / sections);
export const sectionOf = (n: number, count: number, sections: number): string =>
  String.fromCharCode(65 + Math.min(sections - 1, Math.floor((n - 1) / sectionSize(count, sections))));

export function buildDesks(d: Settings['desks'], existing: Desk[] = []): Desk[] {
  const out: Desk[] = [];
  for (const c of CATEGORIES) {
    for (let n = 1; n <= d[c]; n++) {
      const id = deskId(c, n);
      const prev = existing.find(x => x.id === id);
      out.push({ id, category: c, number: n, section: sectionOf(n, d[c], d.sections), maintenance: prev?.maintenance ?? false });
    }
  }
  return out;
}
