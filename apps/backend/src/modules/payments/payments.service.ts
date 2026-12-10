import {
  BadRequestException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ContractStatus, InstallmentStatus, Prisma } from '@prisma/client';
import { IDEMPOTENCY_KEY_REUSED_ERROR_CODE } from '../../common/constants';
import {
  allocateManually,
  allocateOldestFirst,
  AllocationResult,
  assertFullyAllocated,
} from '../../common/installments/allocation';
import { getUtcToday } from '../../common/date/utc-date';
import { buildPaginatedResult, PaginatedResult } from '../../common/pagination/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentMethodLimitService } from '../settings/payment-method-limit.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentQueryDto } from './dto/payment-query.dto';
import { hashPaymentRequest } from './payment-request-hash';

type PaymentDetail = Prisma.PaymentGetPayload<{ include: { allocations: true } }>;

export interface RecordedPayment {
  payment: PaymentDetail;
  replayed: boolean;
}

interface PaymentIdempotency {
  idempotencyKey: string;
  requestHash: string;
}

export type SameTransactionStep = (tx: Prisma.TransactionClient) => Promise<void>;

function isUniqueConstraintViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentMethodLimitService: PaymentMethodLimitService,
  ) {}

  async create(
    tenantId: string,
    createPaymentDto: CreatePaymentDto,
    selectablePaymentMethodWhere: Prisma.PaymentMethodWhereInput = { tenantId },
    idempotencyKey?: string,
  ): Promise<RecordedPayment> {
    await this.assertPaymentTargetsExist(tenantId, createPaymentDto, selectablePaymentMethodWhere);

    const idempotency = idempotencyKey
      ? { idempotencyKey, requestHash: hashPaymentRequest(createPaymentDto) }
      : undefined;

    try {
      return { payment: await this.recordPayment(tenantId, createPaymentDto, idempotency), replayed: false };
    } catch (error) {
      if (idempotency && isUniqueConstraintViolation(error)) {
        return { payment: await this.findReplayedPayment(tenantId, idempotency), replayed: true };
      }
      throw error;
    }
  }

  async createAlongside(
    tenantId: string,
    createPaymentDto: CreatePaymentDto,
    runInSameTransaction: SameTransactionStep,
  ): Promise<PaymentDetail> {
    await this.assertPaymentTargetsExist(tenantId, createPaymentDto, { tenantId });
    return this.recordPayment(tenantId, createPaymentDto, undefined, runInSameTransaction);
  }

  private async assertPaymentTargetsExist(
    tenantId: string,
    createPaymentDto: CreatePaymentDto,
    selectablePaymentMethodWhere: Prisma.PaymentMethodWhereInput,
  ): Promise<void> {
    const contract = await this.prisma.contract.findFirst({
      where: { id: createPaymentDto.contractId, tenantId },
      select: { id: true },
    });
    if (!contract) {
      throw new NotFoundException('Contract not found.');
    }

    if (createPaymentDto.paymentMethodId) {
      const paymentMethod = await this.prisma.paymentMethod.findFirst({
        where: { id: createPaymentDto.paymentMethodId, isActive: true, ...selectablePaymentMethodWhere },
        select: { id: true },
      });
      if (!paymentMethod) {
        throw new NotFoundException('Payment method not found.');
      }
    }
  }

  private async recordPayment(
    tenantId: string,
    createPaymentDto: CreatePaymentDto,
    idempotency: PaymentIdempotency | undefined,
    runInSameTransaction?: SameTransactionStep,
  ): Promise<PaymentDetail> {
    const paymentId = await this.writePaymentWithAllocations(
      tenantId,
      createPaymentDto,
      idempotency,
      runInSameTransaction,
    );

    if (createPaymentDto.paymentMethodId) {
      void this.paymentMethodLimitService.checkAndAlert(tenantId, createPaymentDto.paymentMethodId);
    }

    return this.findOne(tenantId, paymentId);
  }

  private async findReplayedPayment(tenantId: string, idempotency: PaymentIdempotency): Promise<PaymentDetail> {
    const originalPayment = await this.prisma.payment.findUniqueOrThrow({
      where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: idempotency.idempotencyKey } },
      include: { allocations: true },
    });
    if (originalPayment.requestHash !== idempotency.requestHash) {
      throw new UnprocessableEntityException({
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        error: 'Unprocessable Entity',
        message: 'This idempotency key was already used for a different payment.',
        code: IDEMPOTENCY_KEY_REUSED_ERROR_CODE,
      });
    }
    return originalPayment;
  }

  private writePaymentWithAllocations(
    tenantId: string,
    createPaymentDto: CreatePaymentDto,
    idempotency: PaymentIdempotency | undefined,
    runInSameTransaction: SameTransactionStep | undefined,
  ): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      await runInSameTransaction?.(tx);
      await tx.$queryRaw`SELECT "id" FROM "Contract" WHERE "id" = ${createPaymentDto.contractId} AND "tenantId" = ${tenantId} FOR UPDATE`;

      const payment = await tx.payment.create({
        data: {
          tenantId,
          contractId: createPaymentDto.contractId,
          paymentMethodId: createPaymentDto.paymentMethodId,
          amount: createPaymentDto.amount,
          paidAt: createPaymentDto.paidAt ? new Date(createPaymentDto.paidAt) : getUtcToday(),
          note: createPaymentDto.note,
          ...idempotency,
        },
      });

      const outstandingInstallments = await tx.installment.findMany({
        where: {
          contractId: createPaymentDto.contractId,
          status: { in: [InstallmentStatus.PENDING, InstallmentStatus.PARTIALLY_PAID] },
        },
        orderBy: { sequence: 'asc' },
      });

      const allocationResult = this.resolveAllocation(createPaymentDto, outstandingInstallments);

      await tx.paymentAllocation.createMany({
        data: allocationResult.allocations.map((allocation) => ({
          tenantId,
          paymentId: payment.id,
          installmentId: allocation.installmentId,
          amount: allocation.amount,
        })),
      });

      for (const allocation of allocationResult.allocations) {
        const installment = outstandingInstallments.find((item) => item.id === allocation.installmentId);
        if (!installment) {
          continue;
        }
        const newPaidAmount = installment.paidAmount + allocation.amount;
        await tx.installment.update({
          where: { id: installment.id },
          data: {
            paidAmount: newPaidAmount,
            status:
              newPaidAmount >= installment.amount
                ? InstallmentStatus.PAID
                : InstallmentStatus.PARTIALLY_PAID,
          },
        });
      }

      const remainingCount = await tx.installment.count({
        where: {
          contractId: createPaymentDto.contractId,
          status: { in: [InstallmentStatus.PENDING, InstallmentStatus.PARTIALLY_PAID] },
        },
      });
      if (remainingCount === 0) {
        await tx.contract.update({
          where: { id: createPaymentDto.contractId },
          data: { status: ContractStatus.COMPLETED },
        });
      }

      return payment.id;
    });
  }

  async findAll(tenantId: string, query: PaymentQueryDto): Promise<PaginatedResult<PaymentDetail>> {
    const where: Prisma.PaymentWhereInput = { tenantId, contractId: query.contractId };

    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { paidAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: { allocations: true },
      }),
      this.prisma.payment.count({ where }),
    ]);

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  private async findOne(tenantId: string, id: string): Promise<PaymentDetail> {
    const payment = await this.prisma.payment.findFirst({
      where: { id, tenantId },
      include: { allocations: true },
    });
    if (!payment) {
      throw new NotFoundException('Payment not found.');
    }
    return payment;
  }

  private resolveAllocation(
    createPaymentDto: CreatePaymentDto,
    outstandingInstallmentsOldestFirst: { id: string; amount: number; paidAmount: number }[],
  ): AllocationResult {
    try {
      if (createPaymentDto.allocations && createPaymentDto.allocations.length > 0) {
        return allocateManually(
          createPaymentDto.amount,
          createPaymentDto.allocations,
          outstandingInstallmentsOldestFirst,
        );
      }
      const allocationResult = allocateOldestFirst(createPaymentDto.amount, outstandingInstallmentsOldestFirst);
      assertFullyAllocated(allocationResult);
      return allocationResult;
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : 'Invalid payment allocation.');
    }
  }
}
