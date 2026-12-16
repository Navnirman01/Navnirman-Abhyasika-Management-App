import { Badge, cx, type Tone } from '../../components/ui';
import type { DeskStatus, Slot } from '../../types';

export const STATUS_META: Record<DeskStatus, { label: string; tone: Tone; dot: string; tile: string; chair: string }> = {
  occupied: { label: 'Occupied', tone: 'green', dot: 'bg-ok', tile: 'border-ok/30 border-t-ok bg-ok/[.06] hover:border-ok', chair: 'bg-ok' },
  available: { label: 'Available', tone: 'blue', dot: 'bg-brand', tile: 'border-brand/25 border-t-brand bg-brand/[.05] hover:border-brand', chair: 'bg-brand' },
  reserved: { label: 'Reserved', tone: 'orange', dot: 'bg-warn', tile: 'border-warn/40 border-t-warn bg-warn/[.08] hover:border-warn', chair: 'bg-warn' },
  maintenance: { label: 'Maintenance', tone: 'red', dot: 'bg-bad', tile: 'border-bad/30 border-t-bad bg-bad/[.06] hover:border-bad', chair: 'bg-bad' },
};
export const StatusBadge = ({ status }: { status: DeskStatus }) => <Badge tone={STATUS_META[status].tone}>{STATUS_META[status].label}</Badge>;

export const Legend = () => (
  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
    {(Object.keys(STATUS_META) as DeskStatus[]).map(s => (
      <span key={s} className="inline-flex items-center gap-1.5 text-xs text-mute"><span className={cx('w-3 h-3 rounded', STATUS_META[s].dot)} />{STATUS_META[s].label}</span>
    ))}
    <span className="inline-flex items-center gap-1.5 text-xs text-mute"><span className="w-3 h-3 rounded ring-2 ring-[#D4A02B] bg-card" />Premium desk (₹700+)</span>
  </div>
);

export const SLOT_SHORT: Record<Slot, string> = { morning: '6 AM–2 PM', evening: '2 PM–10 PM', full: '6 AM–10 PM' };
