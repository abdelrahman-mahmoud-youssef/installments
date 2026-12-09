import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InstallmentStatus, Prisma, PaymentClaimStatus } from '@prisma/client';
import { buildPaginatedResult, PaginatedResult } from '../../common/pagination/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { ApproveClaimDto } from './dto/approve-claim.dto';
import { DeclineClaimDto } from './dto/decline-claim.dto';
import { PaymentClaimQueryDto } from './dto/payment-claim-query.dto';

const CLAIM_INCLUDE = {
  contract: { select: { productName: true, customer: { select: { name: true } } } },
  installment: { select: { sequence: true, dueDate: true, status: true } },
  paymentMethod: { select: { label: true, details: true } },
} satisfies Prisma.PaymentClaimInclude;

type PaymentClaimDetail = Prisma.PaymentClaimGetPayload<{ include: typeof CLAIM_INCLUDE }>;

const ALREADY_REVIEWED_MESSAGE = 'This claim has already been reviewed.';

function assertPending(claim: { status: PaymentClaimStatus }): void {
  if (claim.status !== PaymentClaimStatus.PENDING) {
    throw new ConflictException(ALREADY_REVIEWED_MESSAGE);
  }
}

async function markReviewed(
  client: Prisma.TransactionClient,
  tenantId: string,
  id: string,
  data: Prisma.PaymentClaimUncheckedUpdateManyInput,
): Promise<void> {
  const { count } = await client.paymentClaim.updateMany({
    where: { id, tenantId, status: PaymentClaimStatus.PENDING },
    data,
  });
  if (count === 0) {
    throw new ConflictException(ALREADY_REVIEWED_MESSAGE);
  }
}

@Injectable()
export class PaymentClaimsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async findAll(
    tenantId: string,
    query: PaymentClaimQueryDto,
  ): Promise<PaginatedResult<PaymentClaimDetail>> {
    const where: Prisma.PaymentClaimWhereInput = { tenantId, status: query.status };

    const [data, total] = await Promise.all([
      this.prisma.paymentClaim.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: CLAIM_INCLUDE,
      }),
      this.prisma.paymentClaim.count({ where }),
    ]);

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async approve(
    tenantId: string,
    reviewerUserId: string,
    id: string,
    dto: ApproveClaimDto,
  ): Promise<PaymentClaimDetail> {
    const claim = await this.findOwned(tenantId, id);
    assertPending(claim);
    if (
      claim.installment &&
      claim.installment.status !== InstallmentStatus.PENDING &&
      claim.installment.status !== InstallmentStatus.PARTIALLY_PAID
    ) {
      throw new BadRequestException('This installment has already been settled through another payment.');
    }

    const finalAmount = dto.amount ?? claim.amount;

    await this.paymentsService.createAlongside(
      tenantId,
      {
        contractId: claim.contractId,
        amount: finalAmount,
        paymentMethodId: claim.paymentMethodId,
        note: `Approved payment claim #${claim.id}`,
        ...(claim.installmentId && {
          allocations: [{ installmentId: claim.installmentId, amount: finalAmount }],
        }),
      },
      (tx) =>
        markReviewed(tx, tenantId, claim.id, {
          amount: finalAmount,
          status: PaymentClaimStatus.APPROVED,
          reviewedByUserId: reviewerUserId,
          reviewedAt: new Date(),
        }),
    );

    return this.findOwned(tenantId, id);
  }

  async decline(
    tenantId: string,
    reviewerUserId: string,
    id: string,
    dto: DeclineClaimDto,
  ): Promise<PaymentClaimDetail> {
    const claim = await this.findOwned(tenantId, id);
    assertPending(claim);

    await markReviewed(this.prisma, tenantId, claim.id, {
      status: PaymentClaimStatus.DECLINED,
      declineReason: dto.reason,
      reviewedByUserId: reviewerUserId,
      reviewedAt: new Date(),
    });

    return this.findOwned(tenantId, id);
  }

  private async findOwned(tenantId: string, id: string): Promise<PaymentClaimDetail> {
    const claim = await this.prisma.paymentClaim.findFirst({
      where: { id, tenantId },
      include: CLAIM_INCLUDE,
    });
    if (!claim) {
      throw new NotFoundException('Payment claim not found.');
    }
    return claim;
  }
}
