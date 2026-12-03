import type { CustomerKind } from '@/lib/enums';

export const ACCESS_LEVELS = ['HIDDEN', 'VIEW', 'ACT'] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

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

export const ACCESS_PRESETS = ['full', 'cashier', 'collector', 'jameyaManager', 'accountant'] as const;
export type AccessPreset = (typeof ACCESS_PRESETS)[number];

export const DEFAULT_ACCESS_PRESET: AccessPreset = 'full';

export interface AccessProfile {
  modules: Record<AccessModule, AccessLevel>;
  actions: Record<AccessAction, boolean>;
}

export type AccessPresets = Record<AccessPreset, AccessProfile>;

export const CUSTOMER_KIND_MODULE: Record<CustomerKind, AccessModule> = {
  CONTRACT: 'customers',
  JAMEYA: 'jameyas',
};

const LEVEL_RANK: Record<AccessLevel, number> = { HIDDEN: 0, VIEW: 1, ACT: 2 };

export function hasAccess(profile: AccessProfile, module: AccessModule, level: AccessLevel): boolean {
  return LEVEL_RANK[profile.modules[module]] >= LEVEL_RANK[level];
}

export function levelsFor(module: AccessModule): readonly AccessLevel[] {
  return VIEW_ONLY_MODULES.includes(module) ? ['HIDDEN', 'VIEW'] : ACCESS_LEVELS;
}

export function matchAccessPreset(profile: AccessProfile, presets: AccessPresets): AccessPreset | null {
  return ACCESS_PRESETS.find((preset) => isSameProfile(presets[preset], profile)) ?? null;
}

function isSameProfile(first: AccessProfile, second: AccessProfile): boolean {
  return (
    ACCESS_MODULES.every((module) => first.modules[module] === second.modules[module]) &&
    ACCESS_ACTIONS.every((action) => first.actions[action] === second.actions[action])
  );
}
