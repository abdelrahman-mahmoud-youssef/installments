import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CalculationMethod, ContractStatus, RecurrenceType } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { PaymentMethodLimitService } from '../settings/payment-method-limit.service';
import { PaymentsService } from './payments.service';

const SCHEDULE_START = new Date('2026-01-01');

describe('PaymentsService idempotency keys', () => {
  let prisma: PrismaService;
  let paymentsService: PaymentsService;

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PrismaService,
        PaymentsService,
        { provide: PaymentMethodLimitService, useValue: { checkAndAlert: jest.fn() } },
      ],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    paymentsService = moduleRef.get(PaymentsService);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createShop(): Promise<string> {
    const suffix = randomUUID();
    const tenant = await prisma.tenant.create({
      data: { name: `Shop ${suffix}`, slug: `shop-${suffix}`, subscriptionExpiresOn: new Date('2099-01-01') },
    });
    return tenant.id;
  }

  async function createContract(tenantId: string, installmentAmounts: number[]): Promise<string> {
    const customer = await prisma.customer.create({ data: { tenantId, name: 'Ahmed', phone: '01000000000' } });
    const totalAmount = installmentAmounts.reduce((sum, amount) => sum + amount, 0);
    const contract = await prisma.contract.create({
      data: {
        tenantId,
        customerId: customer.id,
        productName: 'Fridge',
        productPrice: totalAmount,
        downPayment: 0,
        totalAmount,
        calculationMethod: CalculationMethod.FIXED_COUNT,
        installmentCount: installmentAmounts.length,
        recurrenceType: RecurrenceType.MONTHLY,
        startDate: SCHEDULE_START,
        firstPaymentDate: SCHEDULE_START,
        installments: {
          create: installmentAmounts.map((amount, index) => ({
            tenantId,
            sequence: index + 1,
            dueDate: SCHEDULE_START,
            amount,
          })),
        },
      },
    });
    return contract.id;
  }

  async function countRecords(contractId: string) {
    const [payments, allocations, installments] = await Promise.all([
      prisma.payment.count({ where: { contractId } }),
      prisma.paymentAllocation.count({ where: { payment: { contractId } } }),
      prisma.installment.findMany({ where: { contractId }, orderBy: { sequence: 'asc' }, select: { paidAmount: true } }),
    ]);
    return { payments, allocations, paidAmounts: installments.map((installment) => installment.paidAmount) };
  }

  it('returns the original payment for a repeated key without allocating again', async () => {
    const tenantId = await createShop();
    const contractId = await createContract(tenantId, [500]);
    const idempotencyKey = randomUUID();

    const first = await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey);
    const second = await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey);

    expect(second.id).toBe(first.id);
    expect(second.allocations).toEqual(first.allocations);
    expect(await countRecords(contractId)).toEqual({ payments: 1, allocations: 1, paidAmounts: [500] });
  });

  it('creates one payment when two requests with the same key arrive together', async () => {
    const tenantId = await createShop();
    const contractId = await createContract(tenantId, [500, 500]);
    const idempotencyKey = randomUUID();

    const [first, second] = await Promise.all([
      paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey),
      paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey),
    ]);

    expect(second.id).toBe(first.id);
    expect(await countRecords(contractId)).toEqual({ payments: 1, allocations: 1, paidAmounts: [500, 0] });
  });

  it('rejects a repeated key that carries a different payment', async () => {
    const tenantId = await createShop();
    const contractId = await createContract(tenantId, [500]);
    const idempotencyKey = randomUUID();
    await paymentsService.create(tenantId, { contractId, amount: 300 }, { tenantId }, idempotencyKey);

    await expect(
      paymentsService.create(tenantId, { contractId, amount: 200 }, { tenantId }, idempotencyKey),
    ).rejects.toThrow(UnprocessableEntityException);

    expect(await countRecords(contractId)).toEqual({ payments: 1, allocations: 1, paidAmounts: [300] });
  });

  it('records two payments for two different keys', async () => {
    const tenantId = await createShop();
    const contractId = await createContract(tenantId, [500, 500]);

    await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, randomUUID());
    await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, randomUUID());

    expect(await countRecords(contractId)).toEqual({ payments: 2, allocations: 2, paidAmounts: [500, 500] });
    const contract = await prisma.contract.findUniqueOrThrow({ where: { id: contractId }, select: { status: true } });
    expect(contract.status).toBe(ContractStatus.COMPLETED);
  });

  it('keeps keys separate between shops', async () => {
    const idempotencyKey = randomUUID();
    const firstShop = await createShop();
    const secondShop = await createShop();
    const firstContract = await createContract(firstShop, [500]);
    const secondContract = await createContract(secondShop, [500]);

    await paymentsService.create(firstShop, { contractId: firstContract, amount: 500 }, { tenantId: firstShop }, idempotencyKey);
    await paymentsService.create(secondShop, { contractId: secondContract, amount: 500 }, { tenantId: secondShop }, idempotencyKey);

    expect((await countRecords(firstContract)).payments).toBe(1);
    expect((await countRecords(secondContract)).payments).toBe(1);
  });

  it('leaves no payment behind when the allocation is rejected', async () => {
    const tenantId = await createShop();
    const contractId = await createContract(tenantId, [500]);

    await expect(
      paymentsService.create(tenantId, { contractId, amount: 800 }, { tenantId }, randomUUID()),
    ).rejects.toThrow(BadRequestException);

    expect(await countRecords(contractId)).toEqual({ payments: 0, allocations: 0, paidAmounts: [0] });
  });
});
