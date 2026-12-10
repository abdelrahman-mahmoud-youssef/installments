import { signPrivateAssetPaths } from './sign-asset-paths';

const signKey = (key: string): string => `/assets/${key}?sig=signed`;

describe('signPrivateAssetPaths', () => {
  it('signs private image paths wherever they sit in the response', () => {
    const body = {
      data: [
        {
          photoUrl: '/assets/customer-photos/t/a.jpg',
          contract: { imageUrl: '/uploads/contracts/t/b.png' },
          claims: [{ screenshotUrl: '/assets/payment-claims/t/c.png' }],
        },
      ],
      total: 1,
    };

    expect(signPrivateAssetPaths(body, signKey)).toEqual({
      data: [
        {
          photoUrl: '/assets/customer-photos/t/a.jpg?sig=signed',
          contract: { imageUrl: '/assets/contracts/t/b.png?sig=signed' },
          claims: [{ screenshotUrl: '/assets/payment-claims/t/c.png?sig=signed' }],
        },
      ],
      total: 1,
    });
  });

  it('leaves public images, outside links, plain text and dates as they are', () => {
    const createdAt = new Date('2026-12-10T00:00:00Z');
    const body = {
      logoUrl: '/assets/logos/t.png',
      website: 'https://example.com/assets/customer-photos/t/a.jpg',
      note: 'see /assets/customer-photos/t/a.jpg',
      createdAt,
      amount: 8_570,
      missing: null,
    };

    const signed = signPrivateAssetPaths(body, signKey);

    expect(signed).toEqual(body);
    expect(signed.createdAt).toBe(createdAt);
  });
});
