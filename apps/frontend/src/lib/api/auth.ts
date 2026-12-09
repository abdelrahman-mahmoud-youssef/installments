import type { AccessProfile } from '@/lib/access';
import { SubscriptionStatus, WalletAccess } from '@/lib/enums';
import { apiClient, ApiError, ApiErrorBody, postJson } from './client';

export const DEACTIVATED_ACCOUNT_MESSAGE = 'This account has been deactivated. You can contact support.';

export type Role = 'ADMIN' | 'STAFF';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  businessName: string;
  name: string;
  email: string;
  password: string;
}

export interface CurrentUserSubscription {
  status: SubscriptionStatus;
  expiresOn: string;
  daysRemaining: number;
  isRenewalDueSoon: boolean;
  monthlyPrice: number;
  referralMonthlyPrice: number;
  paymentPhone: string;
}

export interface CurrentUserTenant {
  slug: string;
  displayName: string;
  jameyaEnabled: boolean;
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  tenantId: string;
  role: Role;
  walletAccess: WalletAccess;
  access: AccessProfile;
  twoFactorEnabled: boolean;
  tenant: CurrentUserTenant;
  subscription: CurrentUserSubscription;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export type LoginResponse = { success: true } | { requiresTwoFactor: true; challengeToken: string };

function postAuth(path: string, payload: unknown): Promise<LoginResponse> {
  return postJson<LoginResponse>(`/api/auth/${path}`, payload);
}

export function login(payload: LoginPayload): Promise<LoginResponse> {
  return postAuth('login', payload);
}

export function register(payload: RegisterPayload): Promise<LoginResponse> {
  return postAuth('register', payload);
}

export function verifyTwoFactor(challengeToken: string, code: string): Promise<LoginResponse> {
  return postAuth('verify-2fa', { challengeToken, code });
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
}

export function getMe(): Promise<CurrentUser> {
  return apiClient.get('auth/me');
}

export async function changePassword(payload: ChangePasswordPayload): Promise<void> {
  await postJson<LoginResponse>('/api/auth/change-password', payload);
}

export async function forgotPassword(email: string): Promise<void> {
  const response = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      body ?? { statusCode: response.status, message: 'Something went wrong.', error: 'Error' },
    );
  }
}

export function resetPassword(payload: ResetPasswordPayload): Promise<LoginResponse> {
  return postAuth('reset-password', payload);
}
