const DEFAULT_TRUSTED_PROXY_HOPS = 1;

export const config = {
  get backendUrl(): string {
    const value = process.env.BACKEND_URL;
    if (!value) {
      throw new Error('Missing required environment variable: BACKEND_URL');
    }
    return value;
  },
  get publicBackendUrl(): string {
    const value = process.env.NEXT_PUBLIC_BACKEND_URL;
    if (!value) {
      throw new Error('Missing required environment variable: NEXT_PUBLIC_BACKEND_URL');
    }
    return value;
  },
  get siteUrl(): string {
    return process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  },
  get backendProxySecret(): string | null {
    return process.env.BACKEND_PROXY_SECRET || null;
  },
  get trustedProxyHops(): number {
    return Number(process.env.TRUSTED_PROXY_HOPS ?? DEFAULT_TRUSTED_PROXY_HOPS);
  },
  get googleMapsApiKey(): string | null {
    return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null;
  },
  authCookieName: 'installment_token',
  platformAuthCookieName: 'qistak_platform_token',
  referralCookieName: 'qistak_referral',
  contactEmail: 'support@qistak.com',
} as const;
