import { AccessLevel, CustomerKind, Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { viewableCustomerKinds } from './customer-kind-access';
import { AccessModule, hasAccess } from './staff-access';

export function canSee(user: AuthenticatedUser, module: AccessModule): boolean {
  return user.role === Role.ADMIN || hasAccess(user.access, module, AccessLevel.VIEW);
}

export function allowedCustomerKinds(user: AuthenticatedUser): CustomerKind[] | undefined {
  return user.role === Role.ADMIN ? undefined : viewableCustomerKinds(user.access);
}

export function withoutHiddenContracts<T extends { contracts: unknown[] }>(user: AuthenticatedUser, customer: T): T {
  return canSee(user, 'contracts') ? customer : { ...customer, contracts: [] };
}

export interface ContractCustomer {
  id: string;
  publicId: string;
  name: string;
  phone: string;
}

export function withNameOnlyCustomer<T extends { customer: ContractCustomer }>(
  user: AuthenticatedUser,
  contract: T,
): T | (Omit<T, 'customer'> & { customer: ContractCustomer }) {
  if (canSee(user, 'customers')) {
    return contract;
  }
  const { id, publicId, name, phone } = contract.customer;
  return { ...contract, customer: { id, publicId, name, phone } };
}
