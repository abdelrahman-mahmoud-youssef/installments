const VERSION_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export const PERMISSIONS_RELEASE_VERSION = '1.3.6';

function parseVersion(version: string): number[] | null {
  const match = VERSION_PATTERN.exec(version.trim());
  return match ? match.slice(1).map(Number) : null;
}

export function isOlderVersion(version: string, minimum: string): boolean {
  const current = parseVersion(version);
  const required = parseVersion(minimum);
  if (!current || !required) {
    return false;
  }
  const index = current.findIndex((part, position) => part !== required[position]);
  return index !== -1 && current[index] < required[index];
}

export function predatesPermissionsRelease(lastAppVersion: string | null): boolean {
  return lastAppVersion === null || isOlderVersion(lastAppVersion, PERMISSIONS_RELEASE_VERSION);
}
