import { findCurrentCycle } from './jameya-current-cycle';

const SHARE_COUNT = 2;
const ENTITLEMENT = 1_000;

function cycle(sequence: number, payouts: { customerId: string; amount: number }[], holders = ['a']) {
  return {
    sequence,
    shares: holders.map((customerId) => ({ customerId, contribution: ENTITLEMENT / SHARE_COUNT / holders.length })),
    payouts,
  };
}

describe('findCurrentCycle', () => {
  it('moves past a turn once everything owed on it is handed over', () => {
    const cycles = [cycle(1, [{ customerId: 'a', amount: ENTITLEMENT }]), cycle(2, [])];

    expect(findCurrentCycle(cycles, SHARE_COUNT)?.sequence).toBe(2);
  });

  it('stays on an earlier turn that still owes its holder, whatever its date', () => {
    const cycles = [cycle(1, [{ customerId: 'a', amount: ENTITLEMENT / 2 }]), cycle(2, [])];

    expect(findCurrentCycle(cycles, SHARE_COUNT)?.sequence).toBe(1);
  });

  it('stays on a shared turn until every holder is paid', () => {
    const cycles = [cycle(1, [{ customerId: 'a', amount: ENTITLEMENT / 2 }], ['a', 'b']), cycle(2, [])];

    expect(findCurrentCycle(cycles, SHARE_COUNT)?.sequence).toBe(1);
  });

  it('finds nothing once every turn is paid out', () => {
    const cycles = [
      cycle(1, [{ customerId: 'a', amount: ENTITLEMENT }]),
      cycle(2, [{ customerId: 'a', amount: ENTITLEMENT }]),
    ];

    expect(findCurrentCycle(cycles, SHARE_COUNT)).toBeUndefined();
  });
});
