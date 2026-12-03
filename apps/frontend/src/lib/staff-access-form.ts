import type { AccessProfile } from '@/lib/access';
import type { StaffMember } from '@/lib/api/staff';
import type { StaffAccessInput, StaffWalletAccessInput, StaffWalletScope } from '@/lib/schemas/staff';

function scopeAfterAccessSave(member: StaffMember): StaffWalletScope {
  return member.walletAccess === 'SELECTED' ? 'SELECTED' : 'ALL';
}

function hasSameIds(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((id) => second.includes(id));
}

export function toStaffAccessFormValues(member: StaffMember): StaffAccessInput {
  return {
    modules: { ...member.access.modules },
    actions: { ...member.access.actions },
    walletAccess: scopeAfterAccessSave(member),
    paymentMethodIds: member.paymentMethodIds,
  };
}

export function toAccessProfile(values: StaffAccessInput): AccessProfile {
  return { modules: values.modules, actions: values.actions };
}

export function findWalletScopeUpdate(member: StaffMember, values: StaffAccessInput): StaffWalletAccessInput | null {
  if (values.modules.wallets === 'HIDDEN') {
    return null;
  }
  const currentScope = scopeAfterAccessSave(member);
  const isUnchanged =
    values.walletAccess === currentScope &&
    (currentScope === 'ALL' || hasSameIds(values.paymentMethodIds, member.paymentMethodIds));
  return isUnchanged ? null : { walletAccess: values.walletAccess, paymentMethodIds: values.paymentMethodIds };
}
