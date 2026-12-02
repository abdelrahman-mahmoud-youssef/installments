import { AccessLevel } from '@prisma/client';
import {
  ACCESS_PRESETS,
  ADMIN_ACCESS,
  findAccessRuleViolations,
  hasAccess,
  matchPreset,
  NO_ACCESS,
  PRESET_ACCESS,
  StaffAccessProfile,
  toAccessColumns,
  toAccessProfile,
  withShopFeatures,
} from './staff-access';

function change(
  profile: StaffAccessProfile,
  modules: Partial<StaffAccessProfile['modules']>,
  actions: Partial<StaffAccessProfile['actions']> = {},
): StaffAccessProfile {
  return { modules: { ...profile.modules, ...modules }, actions: { ...profile.actions, ...actions } };
}

describe('staff access rules', () => {
  it('ships presets that follow every rule and recognises each of them', () => {
    for (const preset of ACCESS_PRESETS) {
      expect(findAccessRuleViolations(PRESET_ACCESS[preset])).toEqual([]);
      expect(matchPreset(PRESET_ACCESS[preset])).toBe(preset);
    }
    expect(findAccessRuleViolations(ADMIN_ACCESS)).toEqual([]);
    expect(findAccessRuleViolations(NO_ACCESS)).toEqual([]);
    expect(matchPreset(change(PRESET_ACCESS.cashier, { reports: AccessLevel.VIEW }))).toBeNull();
  });

  it('ranks hidden below view below act', () => {
    const profile = change(NO_ACCESS, { customers: AccessLevel.VIEW, contracts: AccessLevel.ACT });
    expect(hasAccess(profile, 'customers', AccessLevel.VIEW)).toBe(true);
    expect(hasAccess(profile, 'customers', AccessLevel.ACT)).toBe(false);
    expect(hasAccess(profile, 'contracts', AccessLevel.VIEW)).toBe(true);
    expect(hasAccess(profile, 'jameyas', AccessLevel.VIEW)).toBe(false);
  });

  it('names every rule a combination breaks', () => {
    expect(findAccessRuleViolations(change(NO_ACCESS, { dashboard: AccessLevel.ACT }))).toEqual(['viewOnlyModule']);
    expect(findAccessRuleViolations(change(NO_ACCESS, { contracts: AccessLevel.ACT }))).toEqual(['contractsNeedCustomers']);
    expect(findAccessRuleViolations(change(NO_ACCESS, { paymentClaims: AccessLevel.VIEW }))).toEqual([
      'paymentClaimsNeedContracts',
    ]);
    expect(findAccessRuleViolations(change(NO_ACCESS, { reports: AccessLevel.VIEW, customers: AccessLevel.VIEW }))).toEqual([
      'reportsNeedCustomersAndContracts',
    ]);
    expect(
      findAccessRuleViolations(
        change(
          NO_ACCESS,
          { jameyas: AccessLevel.VIEW, contracts: AccessLevel.VIEW, wallets: AccessLevel.VIEW },
          { handOverJameyaPayout: true, cancelContract: true, adjustWalletBalance: true, deleteCustomer: true },
        ),
      ),
    ).toEqual(['payoutNeedsJameyas', 'cancelContractNeedsContracts', 'adjustBalanceNeedsWallets', 'deleteCustomerNeedsCustomers']);
  });

  it('allows jameyas without customers and deleting members with jameyas alone', () => {
    expect(findAccessRuleViolations(change(NO_ACCESS, { jameyas: AccessLevel.ACT }, { deleteCustomer: true }))).toEqual([]);
  });

  it('hides jameyas and their payout switch when the shop has them switched off', () => {
    const profile = withShopFeatures(PRESET_ACCESS.jameyaManager, false);
    expect(profile.modules.jameyas).toBe(AccessLevel.HIDDEN);
    expect(profile.actions.handOverJameyaPayout).toBe(false);
    expect(withShopFeatures(PRESET_ACCESS.jameyaManager, true)).toBe(PRESET_ACCESS.jameyaManager);
  });

  it('round-trips through the stored columns', () => {
    expect(toAccessProfile(toAccessColumns(PRESET_ACCESS.accountant))).toEqual(PRESET_ACCESS.accountant);
  });
});
