import { describe, expect, it } from 'vitest';
import { getDisplayInstallmentStatus } from './enums';

const DUE_DATE = '2026-12-10T00:00:00.000Z';

describe('getDisplayInstallmentStatus', () => {
  it('keeps an unpaid installment pending on its due date', () => {
    expect(getDisplayInstallmentStatus('PENDING', DUE_DATE, '2026-12-10')).toBe('PENDING');
  });

  it('marks an unpaid installment overdue the day after its due date', () => {
    expect(getDisplayInstallmentStatus('PARTIALLY_PAID', DUE_DATE, '2026-12-11')).toBe('OVERDUE');
  });

  it('never marks a paid installment overdue', () => {
    expect(getDisplayInstallmentStatus('PAID', DUE_DATE, '2027-01-01')).toBe('PAID');
  });
});
