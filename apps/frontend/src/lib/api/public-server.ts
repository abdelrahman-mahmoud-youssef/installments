import { fetchBackend } from '@/lib/backend-fetch';
import { TenantBranding } from './branding';
import {
  PublicContractDetail,
  PublicContractPayInfo,
  PublicCustomerResponse,
  PublicOffer,
} from './public';

export async function getPublicCustomer(publicId: string): Promise<PublicCustomerResponse | null> {
  const response = await fetchBackend(`/public/customers/${publicId}`, { cache: 'no-store' });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Failed to load customer.');
  }
  return response.json() as Promise<PublicCustomerResponse>;
}

export async function getPublicContractDetail(
  publicId: string,
  contractPublicId: string,
): Promise<PublicContractDetail | null> {
  const response = await fetchBackend(`/public/customers/${publicId}/contracts/${contractPublicId}`, {
    cache: 'no-store',
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Failed to load contract.');
  }
  return response.json() as Promise<PublicContractDetail>;
}

export async function getContractPayInfo(
  publicId: string,
  contractPublicId: string,
): Promise<PublicContractPayInfo | null> {
  const response = await fetchBackend(
    `/public/customers/${publicId}/contracts/${contractPublicId}/pay-info`,
    { cache: 'no-store' },
  );

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Failed to load payment info.');
  }
  return response.json() as Promise<PublicContractPayInfo>;
}

export async function getPublicShop(publicId: string): Promise<TenantBranding | null> {
  const response = await fetchBackend(`/public/shops/${publicId}`, { cache: 'no-store' });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Failed to load shop.');
  }
  return response.json() as Promise<TenantBranding>;
}

export async function getPublicOffers(publicId: string): Promise<PublicOffer[]> {
  const response = await fetchBackend(`/public/shops/${publicId}/offers`, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error('Failed to load offers.');
  }
  return response.json() as Promise<PublicOffer[]>;
}
