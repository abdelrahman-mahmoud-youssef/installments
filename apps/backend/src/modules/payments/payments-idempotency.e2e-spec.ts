import { BadRequestException, INestApplication, UnprocessableEntityException, ValidationPipe } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { CalculationMethod, ContractStatus, RecurrenceType, Role, WalletAccess } from '@prisma/client';
import { NextFunction, Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { randomUUID } from 'node:crypto';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { AuditLogService } from '../audit/audit-log.service';
import { StaffActivityPushService } from '../push/staff-activity-push.service';
import { PaymentMethodLimitService } from '../settings/payment-method-limit.service';
import { ADMIN_ACCESS } from '../staff-access/staff-access';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

const SCHEDULE_START = new Date('2026-01-01');

async function createShop(prisma: PrismaService): Promise<string> {
  const suffix = randomUUID();
  const tenant = await prisma.tenant.create({
    data: { name: `Shop ${suffix}`, slug: `shop-${suffix}`, subscriptionExpiresOn: new Date('2099-01-01') },
  });
  return tenant.id;
}

async function createContract(prisma: PrismaService, tenantId: string, installmentAmounts: number[]): Promise<string> {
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

async function countRecords(prisma: PrismaService, contractId: string) {
  const [payments, allocations, installments] = await Promise.all([
    prisma.payment.count({ where: { contractId } }),
    prisma.paymentAllocation.count({ where: { payment: { contractId } } }),
    prisma.installment.findMany({ where: { contractId }, orderBy: { sequence: 'asc' }, select: { paidAmount: true } }),
  ]);
  return { payments, allocations, paidAmounts: installments.map((installment) => installment.paidAmount) };
}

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

  it('returns the original payment for a repeated key without allocating again', async () => {
    const tenantId = await createShop(prisma);
    const contractId = await createContract(prisma, tenantId, [500]);
    const idempotencyKey = randomUUID();

    const first = await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey);
    const second = await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey);

    expect(second.payment.id).toBe(first.payment.id);
    expect(second.payment.allocations).toEqual(first.payment.allocations);
    expect([first.replayed, second.replayed]).toEqual([false, true]);
    expect(await countRecords(prisma, contractId)).toEqual({ payments: 1, allocations: 1, paidAmounts: [500] });
  });

  it('creates one payment when two requests with the same key arrive together', async () => {
    const tenantId = await createShop(prisma);
    const contractId = await createContract(prisma, tenantId, [500, 500]);
    const idempotencyKey = randomUUID();

    const [first, second] = await Promise.all([
      paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey),
      paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, idempotencyKey),
    ]);

    expect(second.payment.id).toBe(first.payment.id);
    expect([first.replayed, second.replayed].filter(Boolean)).toHaveLength(1);
    expect(await countRecords(prisma, contractId)).toEqual({ payments: 1, allocations: 1, paidAmounts: [500, 0] });
  });

  it('rejects a repeated key that carries a different payment', async () => {
    const tenantId = await createShop(prisma);
    const contractId = await createContract(prisma, tenantId, [500]);
    const idempotencyKey = randomUUID();
    await paymentsService.create(tenantId, { contractId, amount: 300 }, { tenantId }, idempotencyKey);

    await expect(
      paymentsService.create(tenantId, { contractId, amount: 200 }, { tenantId }, idempotencyKey),
    ).rejects.toThrow(UnprocessableEntityException);

    expect(await countRecords(prisma, contractId)).toEqual({ payments: 1, allocations: 1, paidAmounts: [300] });
  });

  it('records two payments for two different keys', async () => {
    const tenantId = await createShop(prisma);
    const contractId = await createContract(prisma, tenantId, [500, 500]);

    await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, randomUUID());
    await paymentsService.create(tenantId, { contractId, amount: 500 }, { tenantId }, randomUUID());

    expect(await countRecords(prisma, contractId)).toEqual({ payments: 2, allocations: 2, paidAmounts: [500, 500] });
    const contract = await prisma.contract.findUniqueOrThrow({ where: { id: contractId }, select: { status: true } });
    expect(contract.status).toBe(ContractStatus.COMPLETED);
  });

  it('keeps keys separate between shops', async () => {
    const idempotencyKey = randomUUID();
    const firstShop = await createShop(prisma);
    const secondShop = await createShop(prisma);
    const firstContract = await createContract(prisma, firstShop, [500]);
    const secondContract = await createContract(prisma, secondShop, [500]);

    await paymentsService.create(firstShop, { contractId: firstContract, amount: 500 }, { tenantId: firstShop }, idempotencyKey);
    await paymentsService.create(secondShop, { contractId: secondContract, amount: 500 }, { tenantId: secondShop }, idempotencyKey);

    expect((await countRecords(prisma, firstContract)).payments).toBe(1);
    expect((await countRecords(prisma, secondContract)).payments).toBe(1);
  });

  it('leaves no payment behind when the allocation is rejected', async () => {
    const tenantId = await createShop(prisma);
    const contractId = await createContract(prisma, tenantId, [500]);

    await expect(
      paymentsService.create(tenantId, { contractId, amount: 800 }, { tenantId }, randomUUID()),
    ).rejects.toThrow(BadRequestException);

    expect(await countRecords(prisma, contractId)).toEqual({ payments: 0, allocations: 0, paidAmounts: [0] });
  });
});

describe('POST /payments with an Idempotency-Key', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let recordAuditEntry: jest.SpyInstance;
  let actingUser: AuthenticatedUser;
  let baseUrl: string;

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [
        PrismaService,
        PaymentsService,
        AuditLogService,
        { provide: PaymentMethodLimitService, useValue: { checkAndAlert: jest.fn() } },
        { provide: StaffActivityPushService, useValue: { notifyAdmins: jest.fn() } },
        { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.use((request: ExpressRequest & { user?: AuthenticatedUser }, _response: ExpressResponse, next: NextFunction) => {
      request.user = actingUser;
      next();
    });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0);
    baseUrl = await app.getUrl();
    prisma = app.get(PrismaService);
    recordAuditEntry = jest.spyOn(app.get(AuditLogService), 'record');
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  async function signInToNewShop(): Promise<string> {
    const tenantId = await createShop(prisma);
    const admin = await prisma.user.create({
      data: { tenantId, name: 'Owner', email: `owner-${randomUUID()}@example.com`, passwordHash: 'x', role: Role.ADMIN },
    });
    actingUser = {
      userId: admin.id,
      tenantId,
      role: Role.ADMIN,
      email: admin.email,
      name: admin.name,
      walletAccess: WalletAccess.ALL,
      subscriptionExpiresOn: new Date('2099-01-01'),
      jameyaEnabled: true,
      access: ADMIN_ACCESS,
    };
    recordAuditEntry.mockClear();
    return tenantId;
  }

  function postPayment(body: unknown, idempotencyKey: string): Promise<Response> {
    return fetch(`${baseUrl}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    });
  }

  async function countPaymentAuditEntries(tenantId: string): Promise<number> {
    await Promise.all(recordAuditEntry.mock.results.map((result) => result.value));
    return prisma.auditLog.count({ where: { tenantId, action: 'payment.create' } });
  }

  it('answers a repeated key with the original payment, marks it replayed and audits it once', async () => {
    const tenantId = await signInToNewShop();
    const contractId = await createContract(prisma, tenantId, [500]);
    const idempotencyKey = randomUUID();

    const first = await postPayment({ contractId, amount: 500 }, idempotencyKey);
    const second = await postPayment({ contractId, amount: 500 }, idempotencyKey);

    expect([first.status, second.status]).toEqual([201, 201]);
    expect(((await second.json()) as { id: string }).id).toBe(((await first.json()) as { id: string }).id);
    expect(first.headers.get('idempotent-replayed')).toBeNull();
    expect(second.headers.get('idempotent-replayed')).toBe('true');
    expect(await countPaymentAuditEntries(tenantId)).toBe(1);
  });

  it('audits two concurrent requests with the same key once', async () => {
    const tenantId = await signInToNewShop();
    const contractId = await createContract(prisma, tenantId, [500, 500]);
    const idempotencyKey = randomUUID();

    const responses = await Promise.all([
      postPayment({ contractId, amount: 500 }, idempotencyKey),
      postPayment({ contractId, amount: 500 }, idempotencyKey),
    ]);

    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    expect(responses.filter((response) => response.headers.get('idempotent-replayed') === 'true')).toHaveLength(1);
    expect(await countPaymentAuditEntries(tenantId)).toBe(1);
    expect((await countRecords(prisma, contractId)).payments).toBe(1);
  });

  it('rejects a key that is not a UUID before recording anything', async () => {
    const tenantId = await signInToNewShop();
    const contractId = await createContract(prisma, tenantId, [500]);

    const response = await postPayment({ contractId, amount: 500 }, 'not-a-uuid');

    expect(response.status).toBe(400);
    expect((await countRecords(prisma, contractId)).payments).toBe(0);
    expect(await countPaymentAuditEntries(tenantId)).toBe(0);
  });
});
