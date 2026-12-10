import { describe, expect, it } from 'vitest';
import { clientIpFromHeaders } from './client-ip';

describe('clientIpFromHeaders', () => {
  it('takes the address added by the trusted proxy, ignoring ones the caller made up', () => {
    const headers = new Headers({ 'x-forwarded-for': '6.6.6.6, 41.33.1.2' });

    expect(clientIpFromHeaders(headers, 1)).toBe('41.33.1.2');
  });

  it('counts back through more than one trusted proxy', () => {
    const headers = new Headers({ 'x-forwarded-for': '6.6.6.6, 41.33.1.2, 10.0.0.1' });

    expect(clientIpFromHeaders(headers, 2)).toBe('41.33.1.2');
  });

  it('falls back to X-Real-IP and then to nothing', () => {
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': '41.33.1.2' }), 1)).toBe('41.33.1.2');
    expect(clientIpFromHeaders(new Headers(), 1)).toBeNull();
  });
});
