import { hasValidAssetSignature, isPublicAssetKey, signAssetKey } from './asset-signature';

const SECRET = 'asset-signing-secret';
const NOW = 1_800_000_000;
const HOUR = 3_600;
const DAY = 24 * HOUR;

describe('isPublicAssetKey', () => {
  it.each(['logos/tenant-1.png', 'about-images/tenant-1/a.png', 'offer-images/tenant-1/a.w200.jpg'])(
    'treats %s as public',
    (key) => {
      expect(isPublicAssetKey(key)).toBe(true);
    },
  );

  it.each(['customer-ids/tenant-1/a.jpg', 'payment-claims/tenant-1/a.png', 'logos-extra/a.png'])(
    'treats %s as private',
    (key) => {
      expect(isPublicAssetKey(key)).toBe(false);
    },
  );
});

describe('signAssetKey and hasValidAssetSignature', () => {
  const key = 'customer-photos/tenant-1/abc.jpg';

  it('accepts its own signature until it expires', () => {
    const { expiresAt, signature } = signAssetKey(key, SECRET, NOW);

    expect(hasValidAssetSignature(key, { expiresAt, signature }, SECRET, NOW)).toBe(true);
    expect(hasValidAssetSignature(key, { expiresAt, signature }, SECRET, expiresAt)).toBe(false);
  });

  it('lasts at least a day and rounds the expiry up to the hour so links stay cacheable', () => {
    const { expiresAt } = signAssetKey(key, SECRET, NOW + 1);

    expect(expiresAt % HOUR).toBe(0);
    expect(expiresAt - NOW).toBeGreaterThanOrEqual(DAY);
    expect(signAssetKey(key, SECRET, NOW + 2).expiresAt).toBe(expiresAt);
  });

  it('lets the thumbnails of an image use the image signature', () => {
    const signed = signAssetKey(key, SECRET, NOW);

    expect(hasValidAssetSignature('customer-photos/tenant-1/abc.w200.jpg', signed, SECRET, NOW)).toBe(true);
    expect(hasValidAssetSignature('customer-photos/tenant-1/abc.w800.jpg', signed, SECRET, NOW)).toBe(true);
  });

  it('rejects the signature for a different file, a changed expiry, or another secret', () => {
    const { expiresAt, signature } = signAssetKey(key, SECRET, NOW);

    expect(hasValidAssetSignature('customer-photos/tenant-1/other.jpg', { expiresAt, signature }, SECRET, NOW)).toBe(
      false,
    );
    expect(hasValidAssetSignature(key, { expiresAt: expiresAt + HOUR, signature }, SECRET, NOW)).toBe(false);
    expect(hasValidAssetSignature(key, { expiresAt, signature }, 'another-secret', NOW)).toBe(false);
  });

  it.each([
    [{ expiresAt: undefined, signature: undefined }],
    [{ expiresAt: 'soon', signature: 'abc' }],
    [{ expiresAt: NOW + HOUR, signature: ['abc'] }],
  ])('rejects a malformed query %p', (received) => {
    expect(hasValidAssetSignature(key, received, SECRET, NOW)).toBe(false);
  });
});
