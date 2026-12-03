export const ACCESS_AWARE_APP_VERSION = '1.3.6';

function toVersionParts(version: string): number[] {
  return version.split('.').map((part) => Number.parseInt(part, 10) || 0);
}

export function isAppVersionBelow(version: string | null, minimum: string): boolean {
  if (!version) {
    return true;
  }
  const actual = toVersionParts(version);
  const required = toVersionParts(minimum);
  const length = Math.max(actual.length, required.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (actual[index] ?? 0) - (required[index] ?? 0);
    if (difference !== 0) {
      return difference < 0;
    }
  }
  return false;
}
