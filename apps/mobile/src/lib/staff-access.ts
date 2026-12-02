import {
  ACCESS_ACTIONS,
  ACCESS_MODULES,
  AccessAction,
  AccessLevel,
  AccessModule,
  AccessProfile,
  Role,
  WalletAccess,
} from '@/api/auth';
import type { CustomerKind } from '@/api/customers';

export const ACCESS_PRESETS = ['full', 'cashier', 'collector', 'jameyaManager', 'accountant'] as const;

export type AccessPreset = (typeof ACCESS_PRESETS)[number];

export type AccessPresetProfiles = Record<AccessPreset, AccessProfile>;

export const DEFAULT_ACCESS_PRESET: AccessPreset = 'full';

export const VIEW_ONLY_MODULES: readonly AccessModule[] = ['reports', 'dashboard', 'activityLog'];

export const ACCESS_RULE_VIOLATIONS = [
  'viewOnlyModule',
  'contractsNeedCustomers',
  'paymentClaimsNeedContracts',
  'reportsNeedCustomersAndContracts',
  'payoutNeedsJameyas',
  'cancelContractNeedsContracts',
  'adjustBalanceNeedsWallets',
  'deleteCustomerNeedsCustomers',
] as const;

export type AccessRuleViolation = (typeof ACCESS_RULE_VIOLATIONS)[number];

export const ACTION_RULE_VIOLATION: Record<AccessAction, AccessRuleViolation> = {
  handOverJameyaPayout: 'payoutNeedsJameyas',
  cancelContract: 'cancelContractNeedsContracts',
  adjustWalletBalance: 'adjustBalanceNeedsWallets',
  deleteCustomer: 'deleteCustomerNeedsCustomers',
};

export const CUSTOMER_KIND_MODULE: Record<CustomerKind, AccessModule> = {
  CONTRACT: 'customers',
  JAMEYA: 'jameyas',
};

const LEVEL_RANK: Record<AccessLevel, number> = { HIDDEN: 0, VIEW: 1, ACT: 2 };

const LEVEL_CODE: Record<AccessLevel, string> = { HIDDEN: 'h', VIEW: 'v', ACT: 'a' };

export function hasAccess(profile: AccessProfile | undefined, module: AccessModule, level: AccessLevel): boolean {
  const granted = profile?.modules[module];
  return granted !== undefined && LEVEL_RANK[granted] >= LEVEL_RANK[level];
}

export function isActionAvailable(profile: AccessProfile, action: AccessAction): boolean {
  const { modules } = profile;
  const requirements: Record<AccessAction, boolean> = {
    handOverJameyaPayout: modules.jameyas === 'ACT',
    cancelContract: modules.contracts === 'ACT',
    adjustWalletBalance: modules.wallets === 'ACT',
    deleteCustomer: modules.customers === 'ACT' || modules.jameyas === 'ACT',
  };
  return requirements[action];
}

export function findAccessRuleViolations(profile: AccessProfile): AccessRuleViolation[] {
  const { modules, actions } = profile;
  const checks: [boolean, AccessRuleViolation][] = [
    [VIEW_ONLY_MODULES.some((module) => modules[module] === 'ACT'), 'viewOnlyModule'],
    [modules.contracts === 'ACT' && !hasAccess(profile, 'customers', 'VIEW'), 'contractsNeedCustomers'],
    [modules.paymentClaims !== 'HIDDEN' && !hasAccess(profile, 'contracts', 'VIEW'), 'paymentClaimsNeedContracts'],
    [
      modules.reports !== 'HIDDEN' && !(hasAccess(profile, 'customers', 'VIEW') && hasAccess(profile, 'contracts', 'VIEW')),
      'reportsNeedCustomersAndContracts',
    ],
    ...ACCESS_ACTIONS.map((action): [boolean, AccessRuleViolation] => [
      actions[action] && !isActionAvailable(profile, action),
      ACTION_RULE_VIOLATION[action],
    ]),
  ];
  return checks.filter(([violated]) => violated).map(([, violation]) => violation);
}

export function isAccessRuleViolation(value: string): value is AccessRuleViolation {
  return (ACCESS_RULE_VIOLATIONS as readonly string[]).includes(value);
}

function sameProfile(first: AccessProfile, second: AccessProfile): boolean {
  return (
    ACCESS_MODULES.every((module) => first.modules[module] === second.modules[module]) &&
    ACCESS_ACTIONS.every((action) => first.actions[action] === second.actions[action])
  );
}

export function matchPreset(profile: AccessProfile, presets: AccessPresetProfiles): AccessPreset | null {
  return ACCESS_PRESETS.find((preset) => sameProfile(presets[preset], profile)) ?? null;
}

export function accessFingerprint(role: Role, walletAccess: WalletAccess, profile: AccessProfile | undefined): string {
  const modules = ACCESS_MODULES.map((module) => {
    const level = profile?.modules[module];
    return level ? LEVEL_CODE[level] : '-';
  }).join('');
  const actions = ACCESS_ACTIONS.map((action) => (profile?.actions[action] ? '1' : '0')).join('');
  return `${role}:${walletAccess}:${modules}:${actions}`;
}
