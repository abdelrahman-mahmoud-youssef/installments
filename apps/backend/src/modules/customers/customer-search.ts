import { Prisma } from '@prisma/client';
import { normalizeCustomerName, normalizeCustomerPhone } from './customer-input';

export function buildCustomerSearchConditions(search: string): Prisma.CustomerWhereInput[] {
  const phone = normalizeCustomerPhone(search);
  return [
    { name: { contains: normalizeCustomerName(search), mode: Prisma.QueryMode.insensitive } },
    ...(phone ? [{ phone: { contains: phone } }] : []),
  ];
}
