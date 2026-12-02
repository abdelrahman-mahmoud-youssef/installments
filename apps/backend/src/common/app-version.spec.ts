import { isOlderVersion } from './app-version';

describe('isOlderVersion', () => {
  it('compares each part as a number', () => {
    expect(isOlderVersion('1.3.9', '1.3.10')).toBe(true);
    expect(isOlderVersion('1.4.0', '1.3.10')).toBe(false);
    expect(isOlderVersion('1.3.10', '1.3.10')).toBe(false);
    expect(isOlderVersion('0.9.99', '1.0.0')).toBe(true);
  });

  it('never blocks on a version it cannot read', () => {
    expect(isOlderVersion('beta', '1.0.0')).toBe(false);
    expect(isOlderVersion('1.0.0', '')).toBe(false);
  });
});
