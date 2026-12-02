const DIRECTION_MARKS = /[‎‏‪-‮⁦-⁩]/g;
const ARABIC_INDIC_DIGITS = /[٠-٩]/g;
const EXTENDED_ARABIC_INDIC_DIGITS = /[۰-۹]/g;
const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;
const INTERNATIONAL_PREFIX = '+';

function toAsciiDigits(value: string): string {
  return value
    .replace(ARABIC_INDIC_DIGITS, (digit) => String(digit.charCodeAt(0) - ARABIC_INDIC_ZERO))
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, (digit) => String(digit.charCodeAt(0) - EXTENDED_ARABIC_INDIC_ZERO));
}

export function normalizeCustomerName(name: string): string {
  return name.replace(DIRECTION_MARKS, '').replace(/\s+/g, ' ').trim();
}

export function normalizeCustomerPhone(phone: string): string {
  const cleaned = toAsciiDigits(phone.replace(DIRECTION_MARKS, '')).trim();
  const digits = cleaned.replace(/\D/g, '');
  return cleaned.startsWith(INTERNATIONAL_PREFIX) && digits ? `${INTERNATIONAL_PREFIX}${digits}` : digits;
}

export function normalizeWhenString(normalize: (value: string) => string) {
  return ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? normalize(value) : value);
}
