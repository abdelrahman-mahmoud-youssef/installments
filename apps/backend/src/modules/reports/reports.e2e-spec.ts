import { Test } from '@nestjs/testing';
import { CalculationMethod, InstallmentStatus, RecurrenceType } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { addUtcDays, getUtcToday } from '../../common/date/utc-date';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { ReportsService } from './reports.service';

interface PlannedInstallment {
  amount: number;
  paidAmount: number;
  daysFromToday: number;
}

describe('ReportsService overdue figures', () => {
  let prisma: PrismaService;
  let reports: ReportsService;
  const today = getUtcToday();

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({ providers: [PrismaService, ReportsService] }).compile();
    prisma = moduleRef.get(PrismaService);
    reports = moduleRef.get(ReportsService);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createShop(): Promise<string> {
    const suffix = randomUUID();
    const tenant = await prisma.tenant.create({
      data: { name: `Shop ${suffix}`, slug: `shop-${suffix}`, subscriptionExpiresOn: addUtcDays(today, 30) },
    });
    return tenant.id;
  }

  async function createCustomerWith(tenantId: string, name: string, planned: PlannedInstallment[]): Promise<string> {
    const customer = await prisma.customer.create({ data: { tenantId, name, phone: '01000000000' } });
    const totalAmount = planned.reduce((sum, installment) => sum + installment.amount, 0);
    await prisma.contract.create({
      data: {
        tenantId,
        customerId: customer.id,
        productName: 'Phone',
        productPrice: totalAmount,
        downPayment: 0,
        totalAmount,
        calculationMethod: CalculationMethod.FIXED_COUNT,
        installmentCount: planned.length,
        recurrenceType: RecurrenceType.MONTHLY,
        startDate: addUtcDays(today, -90),
        firstPaymentDate: addUtcDays(today, -90),
        installments: {
          create: planned.map((installment, index) => ({
            tenantId,
            sequence: index + 1,
            dueDate: addUtcDays(today, installment.daysFromToday),
            amount: installment.amount,
            paidAmount: installment.paidAmount,
            status:
              installment.paidAmount === 0
                ? InstallmentStatus.PENDING
                : installment.paidAmount >= installment.amount
                  ? InstallmentStatus.PAID
                  : InstallmentStatus.PARTIALLY_PAID,
          })),
        },
      },
    });
    return customer.id;
  }

  it('sums only unpaid parts of installments that are past due, per customer, largest first', async () => {
    const tenantId = await createShop();
    const smaller = await createCustomerWith(tenantId, 'Smaller', [
      { amount: 1_000, paidAmount: 400, daysFromToday: -30 },
      { amount: 1_000, paidAmount: 0, daysFromToday: 0 },
    ]);
    const larger = await createCustomerWith(tenantId, 'Larger', [
      { amount: 2_000, paidAmount: 0, daysFromToday: -60 },
      { amount: 2_000, paidAmount: 2_000, daysFromToday: -30 },
      { amount: 2_000, paidAmount: 500, daysFromToday: -1 },
    ]);
    const otherShop = await createShop();
    await createCustomerWith(otherShop, 'Elsewhere', [{ amount: 9_000, paidAmount: 0, daysFromToday: -10 }]);

    const report = await reports.getReports(tenantId, {});

    expect(report.overdueBalance).toBe(600 + 2_000 + 1_500);
    expect(report.overdueCustomers).toEqual([
      expect.objectContaining({ customerId: larger, overdueBalance: 3_500, overdueInstallmentCount: 2 }),
      expect.objectContaining({ customerId: smaller, overdueBalance: 600, overdueInstallmentCount: 1 }),
    ]);
  });
});
