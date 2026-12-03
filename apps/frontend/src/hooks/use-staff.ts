import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createStaff,
  listAccessPresets,
  listStaff,
  setStaffActive,
  StaffMember,
  updateStaffAccess,
  updateStaffWalletAccess,
} from '@/lib/api/staff';
import { CreateStaffInput, StaffAccessInput } from '@/lib/schemas/staff';
import { findWalletScopeUpdate, toAccessProfile } from '@/lib/staff-access-form';

export const staffKeys = {
  all: ['staff'] as const,
  accessPresets: ['staff-access-presets'] as const,
};

export function useStaff() {
  return useQuery({ queryKey: staffKeys.all, queryFn: listStaff });
}

export function useAccessPresets({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: staffKeys.accessPresets, queryFn: listAccessPresets, staleTime: Infinity, enabled });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStaffInput) => createStaff(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

export function useSetStaffActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => setStaffActive(id, isActive),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

async function saveStaffAccess(member: StaffMember, input: StaffAccessInput): Promise<StaffMember> {
  const updated = await updateStaffAccess(member.id, toAccessProfile(input));
  const walletScopeUpdate = findWalletScopeUpdate(member, input);
  return walletScopeUpdate ? updateStaffWalletAccess(member.id, walletScopeUpdate) : updated;
}

export function useUpdateStaffAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ member, input }: { member: StaffMember; input: StaffAccessInput }) => saveStaffAccess(member, input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

export type { StaffMember };
