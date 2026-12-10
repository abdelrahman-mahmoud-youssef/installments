import { describe, expect, it } from 'vitest';
import { thumbnailUrl } from './assets';

describe('thumbnailUrl', () => {
  it('keeps the signature when switching a signed private image to its thumbnail', () => {
    expect(thumbnailUrl('https://api.test/assets/customer-photos/t/a.jpg?exp=1&sig=ab', 200)).toBe(
      'https://api.test/assets/customer-photos/t/a.w200.jpg?exp=1&sig=ab',
    );
  });

  it('switches a public image to its thumbnail', () => {
    expect(thumbnailUrl('https://api.test/assets/offer-images/t/b.png', 800)).toBe(
      'https://api.test/assets/offer-images/t/b.w800.jpg',
    );
  });

  it('leaves images without thumbnails alone', () => {
    const idImage = 'https://api.test/assets/customer-ids/t/c.jpg?exp=1&sig=ab';

    expect(thumbnailUrl(idImage, 200)).toBe(idImage);
  });
});
