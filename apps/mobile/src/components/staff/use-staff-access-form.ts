import { useCallback, useMemo, useState } from 'react';
import { AccessAction, AccessLevel, AccessModule, AccessProfile } from '@/api/auth';
import { StaffMember } from '@/api/staff';
import { AccessRuleViolation, findAccessRuleViolations } from '@/lib/staff-access';
import { initialWalletScope, WalletScope } from '@/lib/staff-wallet-scope';

export interface StaffAccessForm {
  access: AccessProfile;
  scope: WalletScope;
  selectedIds: string[];
  violations: AccessRuleViolation[];
  reset: (member: StaffMember) => void;
  setModule: (module: AccessModule, level: AccessLevel) => void;
  setAction: (action: AccessAction, enabled: boolean) => void;
  applyProfile: (profile: AccessProfile) => void;
  setScope: (scope: WalletScope) => void;
  toggleWallet: (walletId: string) => void;
  showServerViolations: (violations: AccessRuleViolation[]) => void;
}

const EMPTY_ACCESS: AccessProfile = {
  modules: {
    customers: 'HIDDEN',
    contracts: 'HIDDEN',
    paymentClaims: 'HIDDEN',
    jameyas: 'HIDDEN',
    wallets: 'HIDDEN',
    reports: 'HIDDEN',
    dashboard: 'HIDDEN',
    adsAndOffers: 'HIDDEN',
    activityLog: 'HIDDEN',
  },
  actions: { handOverJameyaPayout: false, cancelContract: false, adjustWalletBalance: false, deleteCustomer: false },
};

function mergeViolations(local: AccessRuleViolation[], server: AccessRuleViolation[]): AccessRuleViolation[] {
  return [...new Set([...local, ...server])];
}

export function useStaffAccessForm(): StaffAccessForm {
  const [access, setAccess] = useState<AccessProfile>(EMPTY_ACCESS);
  const [scope, setScope] = useState<WalletScope>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [serverViolations, setServerViolations] = useState<AccessRuleViolation[]>([]);

  const changeAccess = useCallback((update: (current: AccessProfile) => AccessProfile) => {
    setServerViolations([]);
    setAccess(update);
  }, []);

  const reset = useCallback((member: StaffMember) => {
    setAccess(member.access);
    setScope(initialWalletScope(member));
    setSelectedIds(member.paymentMethodIds);
    setServerViolations([]);
  }, []);

  const setModule = useCallback(
    (module: AccessModule, level: AccessLevel) =>
      changeAccess((current) => ({ ...current, modules: { ...current.modules, [module]: level } })),
    [changeAccess],
  );

  const setAction = useCallback(
    (action: AccessAction, enabled: boolean) =>
      changeAccess((current) => ({ ...current, actions: { ...current.actions, [action]: enabled } })),
    [changeAccess],
  );

  const applyProfile = useCallback((profile: AccessProfile) => changeAccess(() => profile), [changeAccess]);

  const toggleWallet = useCallback((walletId: string) => {
    setSelectedIds((current) =>
      current.includes(walletId) ? current.filter((id) => id !== walletId) : [...current, walletId],
    );
  }, []);

  const violations = useMemo(
    () => mergeViolations(findAccessRuleViolations(access), serverViolations),
    [access, serverViolations],
  );

  return {
    access,
    scope,
    selectedIds,
    violations,
    reset,
    setModule,
    setAction,
    applyProfile,
    setScope,
    toggleWallet,
    showServerViolations: setServerViolations,
  };
}
