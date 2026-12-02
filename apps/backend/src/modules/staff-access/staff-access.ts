import { AccessLevel } from '@prisma/client';

export const ACCESS_MODULES = [
  'customers',
  'contracts',
  'paymentClaims',
  'jameyas',
  'wallets',
  'reports',
  'dashboard',
  'adsAndOffers',
  'activityLog',
] as const;

export type AccessModule = (typeof ACCESS_MODULES)[number];

export const VIEW_ONLY_MODULES: readonly AccessModule[] = ['reports', 'dashboard', 'activityLog'];

export const ACCESS_ACTIONS = ['handOverJameyaPayout', 'cancelContract', 'adjustWalletBalance', 'deleteCustomer'] as const;

export type AccessAction = (typeof ACCESS_ACTIONS)[number];

export interface StaffAccessProfile {
  modules: Record<AccessModule, AccessLevel>;
  actions: Record<AccessAction, boolean>;
}

export const ACCESS_PRESETS = ['full', 'cashier', 'collector', 'jameyaManager', 'accountant'] as const;

export type AccessPreset = (typeof ACCESS_PRESETS)[number];

const LEVEL_RANK: Record<AccessLevel, number> = { HIDDEN: 0, VIEW: 1, ACT: 2 };

const { HIDDEN, VIEW, ACT } = AccessLevel;

function buildProfile(
  modules: Partial<Record<AccessModule, AccessLevel>>,
  actions: Partial<Record<AccessAction, boolean>> = {},
): StaffAccessProfile {
  return {
    modules: Object.fromEntries(ACCESS_MODULES.map((module) => [module, modules[module] ?? HIDDEN])) as Record<
      AccessModule,
      AccessLevel
    >,
    actions: Object.fromEntries(ACCESS_ACTIONS.map((action) => [action, actions[action] ?? false])) as Record<
      AccessAction,
      boolean
    >,
  };
}

export const ADMIN_ACCESS: StaffAccessProfile = buildProfile(
  {
    customers: ACT,
    contracts: ACT,
    paymentClaims: ACT,
    jameyas: ACT,
    wallets: ACT,
    reports: VIEW,
    dashboard: VIEW,
    adsAndOffers: ACT,
    activityLog: VIEW,
  },
  { handOverJameyaPayout: true, cancelContract: true, adjustWalletBalance: true, deleteCustomer: true },
);

export const NO_ACCESS: StaffAccessProfile = buildProfile({});

export const PRESET_ACCESS: Record<AccessPreset, StaffAccessProfile> = {
  full: buildProfile(
    {
      customers: ACT,
      contracts: ACT,
      paymentClaims: ACT,
      jameyas: ACT,
      wallets: ACT,
      reports: VIEW,
      dashboard: VIEW,
      adsAndOffers: VIEW,
    },
    { deleteCustomer: true },
  ),
  cashier: buildProfile({ customers: VIEW, contracts: ACT, paymentClaims: ACT, wallets: ACT }),
  collector: buildProfile({ customers: VIEW, contracts: ACT, paymentClaims: VIEW }),
  jameyaManager: buildProfile({ jameyas: ACT }, { handOverJameyaPayout: true }),
  accountant: buildProfile(
    { customers: VIEW, contracts: VIEW, wallets: ACT, reports: VIEW, dashboard: VIEW },
    { adjustWalletBalance: true },
  ),
};

export function hasAccess(profile: StaffAccessProfile, module: AccessModule, level: AccessLevel): boolean {
  return LEVEL_RANK[profile.modules[module]] >= LEVEL_RANK[level];
}

export type AccessRuleViolation =
  | 'viewOnlyModule'
  | 'contractsNeedCustomers'
  | 'paymentClaimsNeedContracts'
  | 'reportsNeedCustomersAndContracts'
  | 'payoutNeedsJameyas'
  | 'cancelContractNeedsContracts'
  | 'adjustBalanceNeedsWallets'
  | 'deleteCustomerNeedsCustomers';

export function findAccessRuleViolations(profile: StaffAccessProfile): AccessRuleViolation[] {
  const { modules, actions } = profile;
  const checks: [boolean, AccessRuleViolation][] = [
    [VIEW_ONLY_MODULES.some((module) => modules[module] === ACT), 'viewOnlyModule'],
    [modules.contracts === ACT && !hasAccess(profile, 'customers', VIEW), 'contractsNeedCustomers'],
    [modules.paymentClaims !== HIDDEN && !hasAccess(profile, 'contracts', VIEW), 'paymentClaimsNeedContracts'],
    [
      modules.reports !== HIDDEN && !(hasAccess(profile, 'customers', VIEW) && hasAccess(profile, 'contracts', VIEW)),
      'reportsNeedCustomersAndContracts',
    ],
    [actions.handOverJameyaPayout && modules.jameyas !== ACT, 'payoutNeedsJameyas'],
    [actions.cancelContract && modules.contracts !== ACT, 'cancelContractNeedsContracts'],
    [actions.adjustWalletBalance && modules.wallets !== ACT, 'adjustBalanceNeedsWallets'],
    [actions.deleteCustomer && modules.customers !== ACT && modules.jameyas !== ACT, 'deleteCustomerNeedsCustomers'],
  ];
  return checks.filter(([violated]) => violated).map(([, violation]) => violation);
}

export function matchPreset(profile: StaffAccessProfile): AccessPreset | null {
  return ACCESS_PRESETS.find((preset) => sameProfile(PRESET_ACCESS[preset], profile)) ?? null;
}

function sameProfile(first: StaffAccessProfile, second: StaffAccessProfile): boolean {
  return (
    ACCESS_MODULES.every((module) => first.modules[module] === second.modules[module]) &&
    ACCESS_ACTIONS.every((action) => first.actions[action] === second.actions[action])
  );
}

export function withShopFeatures(profile: StaffAccessProfile, jameyaEnabled: boolean): StaffAccessProfile {
  if (jameyaEnabled) {
    return profile;
  }
  return {
    modules: { ...profile.modules, jameyas: HIDDEN },
    actions: { ...profile.actions, handOverJameyaPayout: false },
  };
}

export type StaffAccessColumns = Record<AccessModule, AccessLevel> & Record<AccessAction, boolean>;

export function toAccessProfile(columns: StaffAccessColumns): StaffAccessProfile {
  return {
    modules: Object.fromEntries(ACCESS_MODULES.map((module) => [module, columns[module]])) as Record<
      AccessModule,
      AccessLevel
    >,
    actions: Object.fromEntries(ACCESS_ACTIONS.map((action) => [action, columns[action]])) as Record<
      AccessAction,
      boolean
    >,
  };
}

export function toAccessColumns(profile: StaffAccessProfile): StaffAccessColumns {
  return { ...profile.modules, ...profile.actions };
}
