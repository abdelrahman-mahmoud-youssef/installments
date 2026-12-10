import { createHmac, timingSafeEqual } from 'node:crypto';
import { parseVariantKey } from './image-variants';

export const PUBLIC_ASSET_FOLDERS = ['logos', 'about-images', 'offer-images'] as const;
const SIGNED_URL_LIFETIME_SECONDS = 24 * 60 * 60;
const SIGNED_URL_EXPIRY_STEP_SECONDS = 60 * 60;
const EXTENSION_PATTERN = /\.[^./]+$/;

export interface AssetSignature {
  expiresAt: number;
  signature: string;
}

export function isPublicAssetKey(key: string): boolean {
  return PUBLIC_ASSET_FOLDERS.some((folder) => key.startsWith(`${folder}/`));
}

function signatureScope(key: string): string {
  return parseVariantKey(key)?.baseKey ?? key.replace(EXTENSION_PATTERN, '');
}

function computeSignature(key: string, expiresAt: number, secret: string): string {
  return createHmac('sha256', secret)
    .update(`${signatureScope(key)}|${expiresAt}`)
    .digest('hex');
}

export function signAssetKey(key: string, secret: string, nowSeconds: number): AssetSignature {
  const expiresAt =
    Math.ceil((nowSeconds + SIGNED_URL_LIFETIME_SECONDS) / SIGNED_URL_EXPIRY_STEP_SECONDS) *
    SIGNED_URL_EXPIRY_STEP_SECONDS;
  return { expiresAt, signature: computeSignature(key, expiresAt, secret) };
}

export function hasValidAssetSignature(
  key: string,
  received: { expiresAt: unknown; signature: unknown },
  secret: string,
  nowSeconds: number,
): boolean {
  const expiresAt = Number(received.expiresAt);
  if (!Number.isInteger(expiresAt) || expiresAt <= nowSeconds || typeof received.signature !== 'string') {
    return false;
  }
  const expected = Buffer.from(computeSignature(key, expiresAt, secret));
  const actual = Buffer.from(received.signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
