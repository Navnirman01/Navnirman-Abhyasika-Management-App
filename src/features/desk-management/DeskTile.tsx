import { memo } from 'react';
import { Lock } from 'lucide-react';
import type { DeskInfo } from '../../services/demo/selectors';
import { STATUS_META, SLOT_SHORT } from './parts';
import { cx } from '../../components/ui';
import { fmtDate, todayStr } from '../../utils/format';
import { isPremiumDesk } from '../../utils/fees';
import type { Student } from '../../types';

function DeskTileBase({ info, students, onClick }: { info: DeskInfo; students: Map<string, Student>; onClick: () => void }) {
  const { desk, status, enrollments, reservation } = info;
  const m = STATUS_META[status];
  const e = enrollments[0];
  const name = e ? students.get(e.studentId)?.name : reservation?.name;
  const expired = e && e.validTill < todayStr();
  return (
    <div className="pb-2.5"><button onClick={onClick} aria-label={`Desk ${desk.id} ${m.label}`}
      className={cx('relative w-full text-left rounded-lg border-2 border-t-[6px] p-2.5 sm:p-3 min-h-[92px] sm:min-h-[104px] flex flex-col transition hover:shadow-lg hover:-translate-y-0.5 active:scale-[.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand', m.tile, isPremiumDesk(desk.id) && 'ring-2 ring-[#D4A02B] ring-offset-1 ring-offset-card')}>
      <span className={cx('absolute left-1/2 -translate-x-1/2 -bottom-[13px] w-10 h-2.5 rounded-b-xl', m.chair)} aria-hidden />
      <div className="flex items-center justify-between">
        <span className="font-bold text-base sm:text-lg tracking-tight leading-none">{desk.id}{isPremiumDesk(desk.id) && <span className="ml-1 text-[#D4A02B] text-xs" title="Premium desk">★</span>}</span>
        {status === 'maintenance' ? <Lock size={14} className="text-bad" /> : <span className={cx('w-2.5 h-2.5 rounded-full', m.dot)} />}
      </div>
      <div className="mt-1.5 flex-1 min-w-0">
        {status === 'occupied' && e && (<>
          <div className="text-xs font-semibold truncate">{name}{enrollments.length > 1 && <span className="text-mute font-normal"> +{enrollments.length - 1}</span>}</div>
          <div className="text-[11px] text-mute truncate">{SLOT_SHORT[e.slot]}</div>
          <div className={cx('text-[11px] truncate', expired ? 'text-bad font-medium' : 'text-mute')}>Till {fmtDate(e.validTill)}</div>
        </>)}
        {status === 'reserved' && (<><div className="text-xs font-semibold truncate">{name}</div><div className="text-[11px] text-mute">Until {fmtDate(reservation?.until)}</div></>)}
        {status === 'available' && <div className="text-xs text-brand font-medium mt-1">Available</div>}
        {status === 'maintenance' && <div className="text-xs text-bad font-medium mt-1">Maintenance</div>}
      </div>
    </button></div>
  );
}
export const DeskTile = memo(DeskTileBase);

