const STORED_ASSET_PATH_PATTERN = /^\/(?:assets|uploads)\/([^?#]+)(?:[?#].*)?$/;

export function extractAssetKey(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  return STORED_ASSET_PATH_PATTERN.exec(url)?.[1] ?? null;
}

const SAFE_ASSET_KEY_PATTERN = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

export function isSafeAssetKey(key: string): boolean {
  return SAFE_ASSET_KEY_PATTERN.test(key);
}
