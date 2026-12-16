import { useEffect, useState } from 'react';
import type { FeePlan, Slot } from '../../types';
import { addMonths, todayStr } from '../../utils/format';
import { PLAN_MONTHS, periodFee, slotFee } from '../../utils/fees';

export const slotPrice = (plan: FeePlan | undefined, slot: Slot): number =>
  !plan ? 0 : plan.price;

/**
 * Shared plan / validity / fee state for enrollment & assignment forms.
 * With `monthly` (the desk's monthly fee in paise) the fee follows the tariff: only 1- and 3-month plans,
 * the joining month is charged per day and renewal falls on the 1st. Without it the old plan prices are used.
 */
export function usePlan(plans: FeePlan[], slot: Slot, initialStart = todayStr(), initialPlanId?: string, monthly?: number) {
  const tariff = monthly !== undefined && monthly > 0;
  const usable = tariff ? plans.filter(p => PLAN_MONTHS.includes(p.months)) : plans;
  const list = usable.length ? usable : plans;
  const first = list.find(p => p.id === initialPlanId) ?? list[0];
  const calc = (p: FeePlan | undefined, start: string) => {
    if (!p) return { total: 0, validTill: start };
    if (tariff) { const r = periodFee(slotFee(monthly!, slot), p.months, start); return { total: r.total, validTill: r.validTill }; }
    return { total: slotPrice(p, slot), validTill: addMonths(start, p.months) };
  };
  const [planId, setPlanId] = useState(first?.id ?? '');
  const [start, setStart] = useState(initialStart);
  const init = calc(first, initialStart);
  const [validTill, setValidTill] = useState(init.validTill);
  const [total, setTotal] = useState(String(init.total / 100));
  useEffect(() => {
    const p = list.find(x => x.id === planId) ?? list[0];
    if (!p || !start) return;
    if (p.id !== planId) { setPlanId(p.id); return; }
    const r = calc(p, start);
    setValidTill(r.validTill); setTotal(String(r.total / 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, slot, start, plans, monthly]);
  return { planId, setPlanId, start, setStart, validTill, setValidTill, total, setTotal, plans: list };
}
