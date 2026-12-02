import { Prisma, Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { canSee } from '../staff-access/access-filters';
import { AccessModule } from '../staff-access/staff-access';

const ACTION_PREFIXES_BY_MODULE: Partial<Record<AccessModule, string[]>> = {
  customers: ['customer.'],
  contracts: ['contract.', 'payment.'],
  paymentClaims: ['paymentClaim.'],
  jameyas: ['jameya.', 'jameyaPayment.', 'jameyaPayout.'],
  wallets: ['counterparty.', 'paymentMethod.', 'paymentMethodTransaction.'],
  adsAndOffers: ['announcement.', 'offer.'],
};

export function visibleAuditLogWhere(user: AuthenticatedUser): Prisma.AuditLogWhereInput {
  if (user.role === Role.ADMIN) {
    return {};
  }
  const prefixes = Object.entries(ACTION_PREFIXES_BY_MODULE)
    .filter(([module]) => canSee(user, module as AccessModule))
    .flatMap(([, modulePrefixes]) => modulePrefixes ?? []);
  return { OR: prefixes.map((prefix) => ({ action: { startsWith: prefix } })) };
}
