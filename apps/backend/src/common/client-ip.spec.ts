import { FORWARDED_CLIENT_IP_HEADER, PROXY_SECRET_HEADER, resolveClientIp } from './client-ip';

const SECRET = 'a-shared-secret-between-next-and-the-api';

describe('resolveClientIp', () => {
  it('uses the forwarded address when the web server proves itself with the shared secret', () => {
    const ip = resolveClientIp(
      { ip: '10.0.0.5', headers: { [PROXY_SECRET_HEADER]: SECRET, [FORWARDED_CLIENT_IP_HEADER]: '41.33.1.2' } },
      SECRET,
    );

    expect(ip).toBe('41.33.1.2');
  });

  it('ignores a forwarded address sent with a wrong secret', () => {
    const ip = resolveClientIp(
      { ip: '41.33.9.9', headers: { [PROXY_SECRET_HEADER]: 'guess', [FORWARDED_CLIENT_IP_HEADER]: '1.1.1.1' } },
      SECRET,
    );

    expect(ip).toBe('41.33.9.9');
  });

  it('ignores a forwarded address sent without a secret, as a mobile client would', () => {
    const ip = resolveClientIp({ ip: '41.33.9.9', headers: { [FORWARDED_CLIENT_IP_HEADER]: '1.1.1.1' } }, SECRET);

    expect(ip).toBe('41.33.9.9');
  });

  it('ignores forwarded headers entirely when no secret is configured', () => {
    const ip = resolveClientIp(
      { ip: '41.33.9.9', headers: { [PROXY_SECRET_HEADER]: SECRET, [FORWARDED_CLIENT_IP_HEADER]: '1.1.1.1' } },
      undefined,
    );

    expect(ip).toBe('41.33.9.9');
  });
});
