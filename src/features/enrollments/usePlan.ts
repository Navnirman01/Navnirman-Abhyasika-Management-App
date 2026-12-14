import { useEffect, useState } from 'react';
import type { FeePlan, Slot } from '../../types';
import { addMonths, todayStr } from '../../utils/format';

export const slotPrice = (plan: FeePlan | undefined, slot: Slot): number =>
  !plan ? 0 : slot === 'full' ? plan.price : Math.round((plan.price * 0.7) / 100) * 100;

/** Shared plan / validity / fee state for enrollment & assignment forms. */
export function usePlan(plans: FeePlan[], slot: Slot, initialStart = todayStr(), initialPlanId?: string) {
  const [planId, setPlanId] = useState(initialPlanId && plans.some(p => p.id === initialPlanId) ? initialPlanId : plans[0]?.id ?? '');
  const [start, setStart] = useState(initialStart);
  const [validTill, setValidTill] = useState(addMonths(initialStart, (plans.find(p => p.id === initialPlanId) ?? plans[0])?.months ?? 1));
  const [total, setTotal] = useState(String(slotPrice(plans.find(p => p.id === initialPlanId) ?? plans[0], slot) / 100));
  useEffect(() => {
    const p = plans.find(x => x.id === planId);
    if (!p || !start) return;
    setValidTill(addMonths(start, p.months));
    setTotal(String(slotPrice(p, slot) / 100));
  }, [planId, slot, start, plans]);
  return { planId, setPlanId, start, setStart, validTill, setValidTill, total, setTotal };
}
