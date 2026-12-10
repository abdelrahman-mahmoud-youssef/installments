import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AssetSigner } from './asset-signer';
import { AssetsController, cacheControlFor } from './assets.controller';
import { StorageService } from './storage.service';

describe('cacheControlFor', () => {
  it('returns a short public cache duration for logos, which can be overwritten on re-upload', () => {
    expect(cacheControlFor('logos/tenant-1.png')).toBe('public, max-age=3600');
  });

  it.each(['about-images/tenant-1/abc.png', 'offer-images/tenant-1/abc.jpg'])(
    'returns a long public immutable cache duration for %s, which is never overwritten',
    (key) => {
      expect(cacheControlFor(key)).toBe('public, max-age=31536000, immutable');
    },
  );

  it.each(['customer-photos/tenant-1/abc.jpg', 'contact-photos/tenant-1/abc.jpg', 'contracts/tenant-1/abc.jpg'])(
    'keeps %s in private caches only, for a year',
    (key) => {
      expect(cacheControlFor(key)).toBe('private, max-age=31536000, immutable');
    },
  );

  it.each(['payment-claims/tenant-1/abc.png', 'payment-method-transactions/tenant-1/abc.jpg', 'support-images/tenant-1/abc.jpg'])(
    'keeps %s in private caches for a day',
    (key) => {
      expect(cacheControlFor(key)).toBe('private, max-age=86400');
    },
  );

  it('does not cache ID card images at all', () => {
    expect(cacheControlFor('customer-ids/tenant-1/abc.jpg')).toBeNull();
  });
});

describe('AssetsController', () => {
  const signer = new AssetSigner({ getOrThrow: () => 'jwt-secret-for-tests' } as unknown as ConfigService);
  const storage = {
    getAssetBytes: jest.fn().mockResolvedValue({ buffer: Buffer.from('image'), contentType: 'image/png', isFallback: false }),
    getAssetUrl: jest.fn().mockResolvedValue('https://bucket.example.com/presigned'),
  };
  const controller = new AssetsController(storage as unknown as StorageService, signer);

  function fakeResponse() {
    return { setHeader: jest.fn(), send: jest.fn(), redirect: jest.fn() };
  }

  function requestFor(link: string) {
    const url = new URL(link, 'http://api.test');
    return { path: url.pathname, query: Object.fromEntries(url.searchParams) };
  }

  async function serve(link: string) {
    const res = fakeResponse();
    await controller.serveAsset(requestFor(link) as unknown as Request, res as unknown as Response);
    return res;
  }

  it('refuses a private image without a signature', async () => {
    await expect(serve('/assets/payment-claims/t/proof.png')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a private image whose signature was tampered with', async () => {
    const link = signer.signedPath('payment-claims/t/proof.png').replace(/sig=(\w+)/, (_match, signature: string) => `sig=${'0'.repeat(signature.length)}`);

    await expect(serve(link)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('serves a private image with a valid signature', async () => {
    const res = await serve(signer.signedPath('payment-claims/t/proof.png'));

    expect(res.send).toHaveBeenCalledWith(Buffer.from('image'));
  });

  it('serves the thumbnail of a signed image with the same signature', async () => {
    const link = signer.signedPath('customer-photos/t/face.jpg').replace('face.jpg', 'face.w200.jpg');

    const res = await serve(link);

    expect(res.send).toHaveBeenCalled();
  });

  it('serves a public image without a signature', async () => {
    const res = await serve('/assets/logos/t.png');

    expect(res.send).toHaveBeenCalled();
  });

  it('redirects a signed ID image to short-lived storage', async () => {
    const res = await serve(signer.signedPath('customer-ids/t/front.jpg'));

    expect(res.redirect).toHaveBeenCalledWith(302, 'https://bucket.example.com/presigned');
  });

  it('streams a signed ID image without caching when storage cannot hand out links', async () => {
    storage.getAssetUrl.mockResolvedValueOnce(null);

    const res = await serve(signer.signedPath('customer-ids/t/front.jpg'));

    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    expect(res.send).toHaveBeenCalled();
  });
});
