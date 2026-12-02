import { AccessLevel, CustomerKind } from '@prisma/client';
import { AccessModule, hasAccess, StaffAccessProfile } from './staff-access';

export const CUSTOMER_KIND_MODULE: Record<CustomerKind, AccessModule> = {
  [CustomerKind.CONTRACT]: 'customers',
  [CustomerKind.JAMEYA]: 'jameyas',
};

export function viewableCustomerKinds(profile: StaffAccessProfile): CustomerKind[] {
  return Object.values(CustomerKind).filter((kind) => hasAccess(profile, CUSTOMER_KIND_MODULE[kind], AccessLevel.VIEW));
}

export function canReachCustomerKind(profile: StaffAccessProfile, kind: CustomerKind, level: AccessLevel): boolean {
  return hasAccess(profile, CUSTOMER_KIND_MODULE[kind], level);
}
