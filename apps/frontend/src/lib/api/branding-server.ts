import { fetchBackend } from '@/lib/backend-fetch';
import { TenantBranding } from './branding';

export async function getBrandingServer(token: string): Promise<TenantBranding | null> {
  try {
    const response = await fetchBackend('/settings/branding', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as TenantBranding;
  } catch {
    return null;
  }
}
