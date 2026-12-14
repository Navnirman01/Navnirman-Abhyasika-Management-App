import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { DeskInfo } from '../../services/demo/selectors';
import type { Category, DeskStatus, Student } from '../../types';
import { cx } from '../../components/ui';
import { SEAT_BASE } from '../../utils/desks';

/** Real hall layout: Section 1 = General (1–50), Section 2 = MPSC (51–84), Section 3 = Girls (85–107). */
export const PLAN_SEATS: Record<Category, [number, number]> = { general: [1, 50], mpsc: [51, 84], girls: [85, 107] };
export const SECTION_NO: Record<Category, number> = { general: 1, mpsc: 2, girls: 3 };
export const HALL_NAME: Record<Category, string> = { general: 'Regular Hall / General', mpsc: 'Standard Hall', girls: 'Regular Girls Hall' };

const CELL: Record<DeskStatus, string> = {
  occupied: 'bg-ok/15 border-ok/60 text-ink',
  available: 'bg-card border-line text-ink hover:border-brand',
  reserved: 'bg-warn/15 border-warn/70 text-ink',
  maintenance: 'bg-bad/15 border-bad/60 text-ink',
};
const range = (a: number, b: number) => (a <= b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : Array.from({ length: a - b + 1 }, (_, i) => a - i));

interface PlanProps {
  category: Category;
  infos: DeskInfo[];
  students: Map<string, Student>;
  onOpen: (deskId: string) => void;
  /** seats failing the current filter are dimmed */
  match?: (i: DeskInfo) => boolean;
}

function Zone({ children, className, style, tone = 'seat' }: { children?: ReactNode; className?: string; style?: CSSProperties; tone?: 'seat' | 'entry' | 'door' | 'empty' }) {
  return (
    <div style={style} className={cx('flex items-center justify-center rounded-[4px] text-center text-[9px] sm:text-[10px] font-bold uppercase tracking-wider min-h-[22px] px-1',
      tone === 'seat' && 'bg-brand/10 text-brand', tone === 'entry' && 'bg-brand/20 text-navy dark:text-brand', tone === 'door' && 'bg-bad/15 text-bad',
      tone === 'empty' && 'bg-tint text-mute border border-line', className)}>{children}</div>
  );
}

export function SectionPlan({ category, infos, students, onOpen, match }: PlanProps) {
  const bySeat = useMemo(() => new Map(infos.map(i => [SEAT_BASE[category] + i.desk.number, i])), [infos, category]);
  const [from, to] = PLAN_SEATS[category];

  const seat = (n: number, h = 'h-full') => {
    const i = bySeat.get(n);
    if (!i) return <div key={n} className={cx(h, 'min-h-[26px] rounded-[3px] border border-dashed border-line bg-tint/40 flex items-center justify-center text-[11px] text-mute/60')}>{n}</div>;
    const e = i.enrollments[0];
    const nm = e ? students.get(e.studentId)?.name.split(' ')[0] : i.reservation?.name.split(' ')[0];
    const dim = match && !match(i);
    return (
      <button key={n} onClick={() => onOpen(i.desk.id)} aria-label={`Desk ${i.desk.id} ${i.status}`}
        title={`${i.desk.id} · ${i.status}${e ? ' · ' + (students.get(e.studentId)?.name ?? '') : i.reservation ? ' · ' + i.reservation.name : ''}`}
        className={cx(h, 'w-full min-h-[26px] rounded-[3px] border px-1 flex items-center justify-center sm:justify-between gap-1 transition hover:ring-2 hover:ring-brand/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand', CELL[i.status], dim && 'opacity-20')}>
        <span className="font-bold text-[11px] sm:text-[13px] tabular-nums leading-none">{n}</span>
        {nm && i.status !== 'maintenance' && <span className="hidden sm:block text-[10px] text-mute truncate min-w-0">{nm}{i.enrollments.length > 1 ? ' +' : ''}</span>}
      </button>
    );
  };
  const col = (nums: number[], extra?: ReactNode) => (
    <div className="flex flex-col gap-px h-full">{extra}{nums.map(n => <div key={n} className="flex-1 min-h-0">{seat(n)}</div>)}</div>
  );

  let body: ReactNode = null;

  if (category === 'general') {
    const g = 'grid grid-cols-[1.15fr_1fr_1fr_1.15fr_.7fr] gap-1';
    body = (
      <div className="space-y-1">
        <div className={cx(g, 'h-[310px] sm:h-[340px]')}>
          <Zone>Seating</Zone>{col(range(50, 43))}{col(range(19, 26))}<Zone>Seating</Zone>{col(range(18, 10))}
        </div>
        <div className={g}><div /><Zone tone="entry" className="col-span-2 h-9">Entry</Zone><div /><div /></div>
        <div className={cx(g, 'h-12 sm:h-14')}>
          <Zone tone="empty">Empty</Zone>{col([28, 29])}<div /><div /><div />
        </div>
        <div className={cx(g, 'h-[330px] sm:h-[370px]')}>
          <Zone>Seating</Zone>
          <div className="flex flex-col gap-px h-full"><div style={{ flex: 1.5 }} />{range(36, 41).map(n => <div key={n} style={{ flex: 1.25 }} className="min-h-0">{seat(n)}</div>)}</div>
          <div className="flex flex-col gap-px h-full"><div style={{ flex: 1.5 }} />{range(35, 30).map(n => <div key={n} style={{ flex: 1.25 }} className="min-h-0">{seat(n)}</div>)}</div>
          <Zone className="mt-8">Seating</Zone>{col(range(9, 1))}
        </div>
      </div>
    );
  } else if (category === 'mpsc') {
    const sc = (n: number) => <div key={n} className="h-9 sm:h-10">{seat(n)}</div>;
    body = (
      <div className="grid grid-cols-8 gap-1">
        {range(58, 51).map(sc)}
        <Zone tone="empty" className="col-start-8 row-start-2 row-span-3">Empty</Zone>
        <Zone className="col-span-7 h-8">Seating area</Zone>
        {range(59, 65).map(sc)}
        {range(72, 66).map(sc)}
        <Zone className="col-span-7 h-8">Seating area</Zone>
        <div className="col-span-7 grid grid-cols-6 gap-1">{range(73, 78).map(sc)}</div>
      </div>
    );
  } else {
    const at = (c: number, r: number, rs = 1): CSSProperties => ({ gridColumn: c, gridRow: `${r} / span ${rs}` });
    const A = range(93, 86), B = range(94, 101), C = range(107, 102);
    body = (
      <div className="space-y-1">
        <div className="grid grid-cols-[1fr_3fr_1.4fr] gap-1">
          <div className="h-9 sm:h-10">{seat(85)}</div><Zone tone="empty" className="h-9 sm:h-10">Empty space</Zone><Zone tone="door" className="h-9 sm:h-10">Entry</Zone>
        </div>
        <div className="grid grid-cols-[1fr_.9fr_1fr_1fr_1.5fr] gap-1 auto-rows-[34px] sm:auto-rows-[38px]">
          {A.map((n, i) => <div key={n} style={at(1, i + 1)}>{seat(n)}</div>)}
          <Zone style={at(2, 1, 4)}>Seating</Zone><Zone style={at(2, 5, 4)}>Seating</Zone>
          {B.map((n, i) => <div key={n} style={at(3, i + 1)}>{seat(n)}</div>)}
          <Zone tone="empty" style={at(4, 1, 2)}>Empty</Zone>
          {C.map((n, i) => <div key={n} style={at(4, i + 3)}>{seat(n)}</div>)}
          <Zone style={at(5, 1, 4)}>Seating</Zone><Zone style={at(5, 5, 4)}>Seating</Zone>
        </div>
      </div>
    );
  }

  const extras = infos.filter(i => SEAT_BASE[category] + i.desk.number > to);
  return (
    <div className="rounded-xl border border-line bg-card p-2.5 sm:p-3">
      <div className="text-center text-[11px] sm:text-xs font-bold tracking-wide text-navy dark:text-ink mb-2">SECTION {SECTION_NO[category]} <span className="text-mute font-semibold">| {HALL_NAME[category]} · SEATS {from}–{to}</span></div>
      {body}
      {extras.length > 0 && (
        <div className="mt-3"><div className="text-[11px] font-semibold text-mute mb-1">Extra desks (outside the plan)</div>
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">{extras.map(i => <div key={i.desk.id} className="h-8">{seat(SEAT_BASE[category] + i.desk.number)}</div>)}</div></div>
      )}
    </div>
  );
}
