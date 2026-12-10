import { buildCycleHolders } from './jameya-detail';

interface CycleWithPayouts {
  shares: { customerId: string; contribution: number }[];
  payouts: { customerId: string; amount: number }[];
}

export function findCurrentCycle<Cycle extends CycleWithPayouts>(
  cyclesInOrder: Cycle[],
  shareCount: number,
): Cycle | undefined {
  return cyclesInOrder.find((cycle) =>
    buildCycleHolders(cycle.shares, cycle.payouts, shareCount).some((holder) => holder.remainingAmount > 0),
  );
}
