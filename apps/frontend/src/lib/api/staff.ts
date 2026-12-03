import type { AccessPreset, AccessPresets, AccessProfile } from '@/lib/access';
import { WalletAccess } from '@/lib/enums';
import { CreateStaffInput, StaffWalletAccessInput } from '@/lib/schemas/staff';
import { apiClient } from './client';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  walletAccess: WalletAccess;
  paymentMethodIds: string[];
  createdAt: string;
  access: AccessProfile;
  preset: AccessPreset | null;
  lastAppVersion: string | null;
}

export function listStaff(): Promise<StaffMember[]> {
  return apiClient.get('staff');
}

export function listAccessPresets(): Promise<AccessPresets> {
  return apiClient.get('staff/access-presets');
}

export function createStaff(input: CreateStaffInput): Promise<StaffMember> {
  return apiClient.post('staff', input);
}

export function setStaffActive(id: string, isActive: boolean): Promise<StaffMember> {
  return apiClient.patch(`staff/${id}`, { isActive });
}

export function updateStaffAccess(id: string, access: AccessProfile): Promise<StaffMember> {
  return apiClient.put(`staff/${id}/access`, { modules: access.modules, actions: access.actions });
}

export function updateStaffWalletAccess(id: string, input: StaffWalletAccessInput): Promise<StaffMember> {
  return apiClient.patch(`staff/${id}/wallet-access`, {
    walletAccess: input.walletAccess,
    paymentMethodIds: input.walletAccess === 'SELECTED' ? input.paymentMethodIds : undefined,
  });
}
