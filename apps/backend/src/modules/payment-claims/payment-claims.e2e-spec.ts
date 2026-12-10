import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CalculationMethod, PaymentClaimStatus, RecurrenceType, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { getUtcToday } from '../../common/date/utc-date';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { PaymentsService } from '../payments/payments.service';
import { PaymentMethodLimitService } from '../settings/payment-method-limit.service';
import { PaymentClaimsService } from './payment-claims.service';

const SCHEDULE_START = new Date('2026-01-01');
const INSTALLMENT_AMOUNT = 50_000;
const CLAIM_AMOUNT = 8_570;

interface ClaimFixture {
  tenantId: string;
  reviewerId: string;
  contractId: string;
  claimId: string;
}

describe('PaymentClaimsService review', () => {
  let prisma: PrismaService;
  let claimsService: PaymentClaimsService;

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PrismaService,
        PaymentsService,
        PaymentClaimsService,
        { provide: PaymentMethodLimitService, useValue: { checkAndAlert: jest.fn() } },
      ],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    claimsService = moduleRef.get(PaymentClaimsService);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createPendingClaim(): Promise<ClaimFixture> {
    const suffix = randomUUID();
    const tenant = await prisma.tenant.create({
      data: { name: `Shop ${suffix}`, slug: `shop-${suffix}`, subscriptionExpiresOn: new Date('2099-01-01') },
    });
    const reviewer = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        name: 'Owner',
        email: `owner-${suffix}@example.com`,
        passwordHash: 'unused',
        role: Role.ADMIN,
      },
    });
    const customer = await prisma.customer.create({
      data: { tenantId: tenant.id, name: 'Ahmed', phone: '01000000000' },
    });
    const contract = await prisma.contract.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        productName: 'Phone',
        productPrice: INSTALLMENT_AMOUNT * 2,
        downPayment: 0,
        totalAmount: INSTALLMENT_AMOUNT * 2,
        calculationMethod: CalculationMethod.FIXED_COUNT,
        installmentCount: 2,
        recurrenceType: RecurrenceType.MONTHLY,
        startDate: SCHEDULE_START,
        firstPaymentDate: SCHEDULE_START,
        installments: {
          create: [1, 2].map((sequence) => ({
            tenantId: tenant.id,
            sequence,
            dueDate: SCHEDULE_START,
            amount: INSTALLMENT_AMOUNT,
          })),
        },
      },
    });
    const paymentMethod = await prisma.paymentMethod.create({
      data: { tenantId: tenant.id, label: 'Vodafone Cash', details: '01000000000' },
    });
    const claim = await prisma.paymentClaim.create({
      data: {
        tenantId: tenant.id,
        contractId: contract.id,
        paymentMethodId: paymentMethod.id,
        amount: CLAIM_AMOUNT,
        screenshotUrl: '/assets/payment-claims/proof.png',
      },
    });
    return { tenantId: tenant.id, reviewerId: reviewer.id, contractId: contract.id, claimId: claim.id };
  }

  function paymentCount(contractId: string): Promise<number> {
    return prisma.payment.count({ where: { contractId } });
  }

  it('records one payment when the same claim is approved twice at the same time', async () => {
    const fixture = await createPendingClaim();

    const results = await Promise.allSettled([
      claimsService.approve(fixture.tenantId, fixture.reviewerId, fixture.claimId, {}),
      claimsService.approve(fixture.tenantId, fixture.reviewerId, fixture.claimId, {}),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected?.status === 'rejected' && rejected.reason).toBeInstanceOf(ConflictException);
    expect(await paymentCount(fixture.contractId)).toBe(1);
  });

  it('refuses a second approval after the first one finished', async () => {
    const fixture = await createPendingClaim();
    await claimsService.approve(fixture.tenantId, fixture.reviewerId, fixture.claimId, {});

    await expect(
      claimsService.approve(fixture.tenantId, fixture.reviewerId, fixture.claimId, {}),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(await paymentCount(fixture.contractId)).toBe(1);
  });

  it('lets only one of an approval and a decline win when they race', async () => {
    const fixture = await createPendingClaim();

    const results = await Promise.allSettled([
      claimsService.approve(fixture.tenantId, fixture.reviewerId, fixture.claimId, {}),
      claimsService.decline(fixture.tenantId, fixture.reviewerId, fixture.claimId, { reason: 'Unclear proof' }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const claim = await prisma.paymentClaim.findUniqueOrThrow({ where: { id: fixture.claimId } });
    expect(await paymentCount(fixture.contractId)).toBe(claim.status === PaymentClaimStatus.APPROVED ? 1 : 0);
  });

  it('dates an approved claim on the business day, like a payment entered by hand', async () => {
    const fixture = await createPendingClaim();

    await claimsService.approve(fixture.tenantId, fixture.reviewerId, fixture.claimId, {});

    const payment = await prisma.payment.findFirstOrThrow({ where: { contractId: fixture.contractId } });
    expect(payment.paidAt).toEqual(getUtcToday());
  });
});
