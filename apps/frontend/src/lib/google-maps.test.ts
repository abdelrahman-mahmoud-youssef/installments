import { afterEach, describe, expect, it, vi } from 'vitest';
import { isGoogleMapsUrl, resolveMapCoordinates } from './google-maps';

function redirectTo(location: string): Response {
  return new Response(null, { status: 302, headers: { location } });
}

describe('isGoogleMapsUrl', () => {
  it.each([
    'https://maps.app.goo.gl/abc',
    'https://goo.gl/maps/abc',
    'https://www.google.com/maps/place/x',
    'https://maps.google.com.eg/?q=1',
  ])('accepts %s', (url) => {
    expect(isGoogleMapsUrl(new URL(url))).toBe(true);
  });

  it.each([
    'http://maps.app.goo.gl/abc',
    'https://169.254.169.254/latest/meta-data',
    'https://localhost:3001/health',
    'https://google.com.evil.example/maps',
    'https://maps.app.goo.gl.evil.example/abc',
  ])('rejects %s', (url) => {
    expect(isGoogleMapsUrl(new URL(url))).toBe(false);
  });
});

describe('resolveMapCoordinates', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads coordinates straight from a full map link without fetching it', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const coordinates = await resolveMapCoordinates('https://www.google.com/maps/place/Shop/@30.0444,31.2357,17z');

    expect(coordinates).toEqual({ lat: 30.0444, lng: 31.2357 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('follows a short link through Google hosts to its coordinates', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(redirectTo('https://www.google.com/maps/place/Shop/@30.0444,31.2357,17z'))
        .mockResolvedValueOnce(new Response(null, { status: 200 })),
    );

    expect(await resolveMapCoordinates('https://maps.app.goo.gl/abc')).toEqual({ lat: 30.0444, lng: 31.2357 });
  });

  it('never fetches a link that is not on a Google Maps host', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    expect(await resolveMapCoordinates('https://169.254.169.254/latest/meta-data')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('stops when a short link redirects away from Google', async () => {
    const fetchSpy = vi.fn().mockResolvedValueOnce(redirectTo('http://10.0.0.5/@30.0444,31.2357'));
    vi.stubGlobal('fetch', fetchSpy);

    expect(await resolveMapCoordinates('https://maps.app.goo.gl/abc')).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
