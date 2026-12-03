import { AccessAction, AccessModule, AccessProfile, hasAccess, VIEW_ONLY_MODULES } from './access';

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

export const VIOLATION_FIELD: Record<AccessRuleViolation, AccessModule | AccessAction | null> = {
  viewOnlyModule: null,
  contractsNeedCustomers: 'contracts',
  paymentClaimsNeedContracts: 'paymentClaims',
  reportsNeedCustomersAndContracts: 'reports',
  payoutNeedsJameyas: 'handOverJameyaPayout',
  cancelContractNeedsContracts: 'cancelContract',
  adjustBalanceNeedsWallets: 'adjustWalletBalance',
  deleteCustomerNeedsCustomers: 'deleteCustomer',
};

export const ACTION_MODULES: Record<AccessAction, readonly AccessModule[]> = {
  handOverJameyaPayout: ['jameyas'],
  cancelContract: ['contracts'],
  adjustWalletBalance: ['wallets'],
  deleteCustomer: ['customers', 'jameyas'],
};

export function canEnableAction(profile: AccessProfile, action: AccessAction): boolean {
  return ACTION_MODULES[action].some((module) => profile.modules[module] === 'ACT');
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
    [actions.handOverJameyaPayout && !canEnableAction(profile, 'handOverJameyaPayout'), 'payoutNeedsJameyas'],
    [actions.cancelContract && !canEnableAction(profile, 'cancelContract'), 'cancelContractNeedsContracts'],
    [actions.adjustWalletBalance && !canEnableAction(profile, 'adjustWalletBalance'), 'adjustBalanceNeedsWallets'],
    [actions.deleteCustomer && !canEnableAction(profile, 'deleteCustomer'), 'deleteCustomerNeedsCustomers'],
  ];
  return checks.filter(([isViolated]) => isViolated).map(([, violation]) => violation);
}

export function toAccessRuleViolations(codes: readonly string[]): AccessRuleViolation[] {
  return ACCESS_RULE_VIOLATIONS.filter((violation) => codes.includes(violation));
}
