import { timingSafeEqual } from 'node:crypto';

export const FORWARDED_CLIENT_IP_HEADER = 'x-client-ip';
export const PROXY_SECRET_HEADER = 'x-proxy-secret';

type HeaderValue = string | string[] | undefined;

export interface ClientIpSource {
  ip?: string;
  headers: Record<string, HeaderValue>;
}

function firstValue(value: HeaderValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function secretsMatch(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

export function resolveClientIp(request: ClientIpSource, proxySecret: string | undefined): string {
  const socketIp = request.ip ?? 'unknown';
  if (!proxySecret) {
    return socketIp;
  }
  const receivedSecret = firstValue(request.headers[PROXY_SECRET_HEADER]);
  const forwardedIp = firstValue(request.headers[FORWARDED_CLIENT_IP_HEADER])?.trim();
  if (!receivedSecret || !forwardedIp || !secretsMatch(receivedSecret, proxySecret)) {
    return socketIp;
  }
  return forwardedIp;
}
