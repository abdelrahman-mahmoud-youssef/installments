import { businessDateOf } from './utc-date';

describe('businessDateOf', () => {
  it('moves to the next day at midnight in Cairo, before midnight UTC', () => {
    expect(businessDateOf(new Date('2026-12-09T22:30:00Z'))).toEqual(new Date('2026-12-10T00:00:00Z'));
  });

  it('keeps the same day late in the Cairo evening', () => {
    expect(businessDateOf(new Date('2026-12-09T21:30:00Z'))).toEqual(new Date('2026-12-09T00:00:00Z'));
  });

  it('follows Cairo summer time', () => {
    expect(businessDateOf(new Date('2026-07-09T21:30:00Z'))).toEqual(new Date('2026-07-10T00:00:00Z'));
  });
});
