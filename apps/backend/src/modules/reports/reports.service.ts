import { Injectable } from '@nestjs/common';
import { ContractStatus, InstallmentStatus, Prisma } from '@prisma/client';
import { addUtcDays, getUtcToday, resolveMonthStart, startOfUtcMonth } from '../../common/date/utc-date';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportQueryDto } from './dto/report-query.dto';

const OVERDUE_CUSTOMERS_LIMIT = 100;
const OUTSTANDING_STATUSES = [InstallmentStatus.PENDING, InstallmentStatus.PARTIALLY_PAID];

interface OverdueCustomerRow {
  customerId: string;
  customerName: string;
  customerPhone: string;
  overdueBalance: bigint;
  overdueInstallmentCount: bigint;
}

export interface OverdueCustomerSummary {
  customerId: string;
  customerName: string;
  customerPhone: string;
  overdueBalance: number;
  overdueInstallmentCount: number;
}

export interface ReportsResponse {
  todayCollections: number;
  monthlyCollections: number;
  overdueBalance: number;
  totalRemainingBalance: number;
  collectedRatio: number;
  overdueCustomers: OverdueCustomerSummary[];
  totalContracts: number;
  activeContracts: number;
  totalCustomers: number;
  installmentsThisMonth: number;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getReports(tenantId: string, query: ReportQueryDto): Promise<ReportsResponse> {
    const today = getUtcToday();
    const tomorrow = addUtcDays(today, 1);
    const monthStart = resolveMonthStart(query.month, today);
    const monthEnd = startOfUtcMonth(monthStart, 1);

    const [
      todayPayments,
      monthlyPayments,
      overdueTotals,
      overdueCustomers,
      totalContracts,
      activeContracts,
      totalCustomers,
      installmentsThisMonth,
      scheduledTotals,
    ] = await Promise.all([
      this.prisma.payment.aggregate({
        where: { tenantId, paidAt: { gte: today, lt: tomorrow } },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: { tenantId, paidAt: { gte: monthStart, lt: monthEnd } },
        _sum: { amount: true },
      }),
      this.prisma.installment.aggregate({
        where: { tenantId, status: { in: OUTSTANDING_STATUSES }, dueDate: { lt: today } },
        _sum: { amount: true, paidAmount: true },
      }),
      this.findTopOverdueCustomers(tenantId, today),
      this.prisma.contract.count({ where: { tenantId } }),
      this.prisma.contract.count({ where: { tenantId, status: ContractStatus.ACTIVE } }),
      this.prisma.customer.count({ where: { tenantId } }),
      this.prisma.installment.count({
        where: { tenantId, dueDate: { gte: monthStart, lt: monthEnd } },
      }),
      this.prisma.installment.aggregate({
        where: { tenantId, contract: { status: ContractStatus.ACTIVE } },
        _sum: { amount: true, paidAmount: true },
      }),
    ]);

    const scheduledTotal = scheduledTotals._sum.amount ?? 0;
    const collectedTotal = scheduledTotals._sum.paidAmount ?? 0;

    return {
      todayCollections: todayPayments._sum.amount ?? 0,
      monthlyCollections: monthlyPayments._sum.amount ?? 0,
      overdueBalance: (overdueTotals._sum.amount ?? 0) - (overdueTotals._sum.paidAmount ?? 0),
      totalRemainingBalance: scheduledTotal - collectedTotal,
      collectedRatio: scheduledTotal > 0 ? collectedTotal / scheduledTotal : 0,
      overdueCustomers,
      totalContracts,
      activeContracts,
      totalCustomers,
      installmentsThisMonth,
    };
  }

  private async findTopOverdueCustomers(tenantId: string, today: Date): Promise<OverdueCustomerSummary[]> {
    const rows = await this.prisma.$queryRaw<OverdueCustomerRow[]>`
      SELECT
        contract."customerId" AS "customerId",
        customer."name" AS "customerName",
        customer."phone" AS "customerPhone",
        SUM(installment."amount" - installment."paidAmount")::bigint AS "overdueBalance",
        COUNT(*)::bigint AS "overdueInstallmentCount"
      FROM "Installment" installment
      JOIN "Contract" contract ON contract."id" = installment."contractId"
      JOIN "Customer" customer ON customer."id" = contract."customerId"
      WHERE installment."tenantId" = ${tenantId}
        AND installment."status"::text IN (${Prisma.join(OUTSTANDING_STATUSES)})
        AND installment."dueDate" < ${today}
      GROUP BY contract."customerId", customer."name", customer."phone"
      ORDER BY "overdueBalance" DESC
      LIMIT ${OVERDUE_CUSTOMERS_LIMIT}
    `;
    return rows.map((row) => ({
      customerId: row.customerId,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      overdueBalance: Number(row.overdueBalance),
      overdueInstallmentCount: Number(row.overdueInstallmentCount),
    }));
  }
}
