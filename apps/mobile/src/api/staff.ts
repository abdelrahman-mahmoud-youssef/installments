import type { AccessPreset, AccessPresetProfiles } from '@/lib/staff-access';
import { AccessProfile, WalletAccess } from './auth';
import { apiClient } from './client';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  walletAccess: WalletAccess;
  paymentMethodIds: string[];
  access: AccessProfile;
  preset: AccessPreset | null;
  lastAppVersion: string | null;
  createdAt: string;
}

export interface StaffWalletAccessInput {
  walletAccess: WalletAccess;
  paymentMethodIds: string[];
}

export interface CreateStaffInput {
  name: string;
  email: string;
  password: string;
  preset: AccessPreset;
}

export function listStaff(): Promise<StaffMember[]> {
  return apiClient.get('staff');
}

export function createStaff(input: CreateStaffInput): Promise<StaffMember> {
  return apiClient.post('staff', input);
}

export function setStaffActive(id: string, isActive: boolean): Promise<StaffMember> {
  return apiClient.patch(`staff/${id}`, { isActive });
}

export function setStaffWalletAccess(id: string, input: StaffWalletAccessInput): Promise<StaffMember> {
  return apiClient.patch(`staff/${id}/wallet-access`, input);
}

export function listAccessPresets(): Promise<AccessPresetProfiles> {
  return apiClient.get('staff/access-presets');
}

export function setStaffAccess(id: string, access: AccessProfile): Promise<StaffMember> {
  return apiClient.put(`staff/${id}/access`, access);
}
