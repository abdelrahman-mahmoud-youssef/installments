import { extractAssetKey } from './asset-key';
import { isPublicAssetKey } from './asset-signature';

export type AssetKeySigner = (key: string) => string;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
}

function signPath(path: string, signKey: AssetKeySigner): string {
  const key = extractAssetKey(path);
  return key && !isPublicAssetKey(key) ? signKey(key) : path;
}

export function signPrivateAssetPaths<T>(value: T, signKey: AssetKeySigner): T {
  if (typeof value === 'string') {
    return signPath(value, signKey) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => signPrivateAssetPaths(item, signKey)) as T;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([field, fieldValue]) => [field, signPrivateAssetPaths(fieldValue, signKey)]),
    ) as T;
  }
  return value;
}
