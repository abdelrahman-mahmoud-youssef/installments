export function clientIpFromHeaders(requestHeaders: Headers, trustedProxyHops: number): string | null {
  const addresses = (requestHeaders.get('x-forwarded-for') ?? '')
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean);
  if (addresses.length === 0) {
    return requestHeaders.get('x-real-ip');
  }
  return addresses[Math.max(addresses.length - trustedProxyHops, 0)];
}
