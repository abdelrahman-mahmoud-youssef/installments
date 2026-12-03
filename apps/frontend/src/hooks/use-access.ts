import { AccessAction, AccessLevel, AccessModule, CUSTOMER_KIND_MODULE, hasAccess } from '@/lib/access';
import type { CustomerKind } from '@/lib/enums';
import { useCurrentUser } from './use-current-user';

export interface Access {
  isLoading: boolean;
  isAdmin: boolean;
  isJameyaEnabled: boolean;
  hasLevel: (module: AccessModule, level: AccessLevel) => boolean;
  canView: (module: AccessModule) => boolean;
  canAct: (module: AccessModule) => boolean;
  can: (action: AccessAction) => boolean;
  canActOnCustomerKind: (kind: CustomerKind) => boolean;
}

export function useAccess(): Access {
  const { data: currentUser, isLoading } = useCurrentUser();
  const profile = currentUser?.access;

  const hasLevel = (module: AccessModule, level: AccessLevel) => Boolean(profile && hasAccess(profile, module, level));
  const canAct = (module: AccessModule) => hasLevel(module, 'ACT');

  return {
    isLoading,
    isAdmin: currentUser?.role === 'ADMIN',
    isJameyaEnabled: currentUser?.tenant.jameyaEnabled === true,
    hasLevel,
    canView: (module) => hasLevel(module, 'VIEW'),
    canAct,
    can: (action) => profile?.actions[action] === true,
    canActOnCustomerKind: (kind) => canAct(CUSTOMER_KIND_MODULE[kind]),
  };
}
