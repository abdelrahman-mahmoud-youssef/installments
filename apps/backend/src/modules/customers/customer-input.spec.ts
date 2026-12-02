import { normalizeCustomerName, normalizeCustomerPhone } from './customer-input';

describe('normalizeCustomerPhone', () => {
  it('removes the direction marks and spaces a phone keeps when copied from contacts', () => {
    expect(normalizeCustomerPhone('‭0102 6099476‬')).toBe('01026099476');
  });

  it('turns Arabic digits into ASCII digits', () => {
    expect(normalizeCustomerPhone('‭٠١٢١ ٠٠٩٦٧٣٤‬')).toBe('01210096734');
    expect(normalizeCustomerPhone('۰۱۲۳')).toBe('0123');
  });

  it('keeps a leading plus and drops every other symbol', () => {
    expect(normalizeCustomerPhone('‭+20 106 5626885‬')).toBe('+201065626885');
    expect(normalizeCustomerPhone('010-1234-5678')).toBe('01012345678');
  });

  it('returns an empty string when there are no digits', () => {
    expect(normalizeCustomerPhone(' ‭‬ ')).toBe('');
    expect(normalizeCustomerPhone('+')).toBe('');
  });
});

describe('normalizeCustomerName', () => {
  it('trims, collapses inner spaces and removes direction marks', () => {
    expect(normalizeCustomerName('  احمد   حمدي العبد ‬')).toBe('احمد حمدي العبد');
  });

  it('returns an empty string for a name made only of spaces', () => {
    expect(normalizeCustomerName(' ‏ ')).toBe('');
  });
});
