import { headers } from 'next/headers';
import { clientIpFromHeaders } from '@/lib/client-ip';
import { config } from '@/lib/config';

const FORWARDED_CLIENT_IP_HEADER = 'X-Client-IP';
const PROXY_SECRET_HEADER = 'X-Proxy-Secret';

export type BackendRequestInit = Omit<RequestInit, 'headers'> & { headers?: Record<string, string> };

async function forwardedClientHeaders(): Promise<Record<string, string>> {
  const secret = config.backendProxySecret;
  if (!secret) {
    return {};
  }
  const clientIp = clientIpFromHeaders(await headers(), config.trustedProxyHops);
  return clientIp ? { [FORWARDED_CLIENT_IP_HEADER]: clientIp, [PROXY_SECRET_HEADER]: secret } : {};
}

export async function fetchBackend(path: string, init: BackendRequestInit = {}): Promise<Response> {
  return fetch(`${config.backendUrl}${path}`, {
    ...init,
    headers: { ...(await forwardedClientHeaders()), ...init.headers },
  });
}
