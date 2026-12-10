import { extractAssetKey, isSafeAssetKey } from './asset-key';

describe('extractAssetKey', () => {
  it.each([
    ['/assets/contracts/tenant-1/abc.jpg', 'contracts/tenant-1/abc.jpg'],
    ['/uploads/customer-photos/tenant-1/abc.png', 'customer-photos/tenant-1/abc.png'],
    ['/assets/payment-claims/tenant-1/abc.png?exp=1&sig=ab', 'payment-claims/tenant-1/abc.png'],
  ])('reads the storage key from %s', (url, expectedKey) => {
    expect(extractAssetKey(url)).toBe(expectedKey);
  });

  it.each([null, undefined, '', 'https://picsum.photos/seed/x/600/400', 'contracts/tenant-1/abc.jpg'])(
    'ignores %s, which is not a stored upload',
    (url) => {
      expect(extractAssetKey(url)).toBeNull();
    },
  );
});

describe('isSafeAssetKey', () => {
  it.each([
    'logos/0b5d6c2e-1f3a-4c55-9d1e-2f6a7b8c9d0e.png',
    'customer-photos/tenant-1/abc.w200.jpg',
    'payment-claims/tenant-1/3f1c2b7a-1d2e-4f5a-8b9c-0d1e2f3a4b5c.png',
  ])('accepts the stored key %s', (key) => {
    expect(isSafeAssetKey(key)).toBe(true);
  });

  it.each([
    '',
    '/etc/passwd',
    'payment-claims/../../.env',
    'payment-claims/tenant-1/..',
    'payment-claims/./tenant-1/abc.png',
    'payment-claims//abc.png',
    'payment-claims/tenant-1/',
    'payment-claims\\..\\.env',
    'payment-claims/%2e%2e/.env',
    'payment-claims/.hidden',
  ])('rejects %s', (key) => {
    expect(isSafeAssetKey(key)).toBe(false);
  });
});
