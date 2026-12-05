import { Body, Controller, Get, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { IDEMPOTENT_REPLAYED_HEADER } from '../../common/constants';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { IdempotencyKey } from '../../common/decorators/idempotency-key.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentQueryDto } from './dto/payment-query.dto';
import { buildViewablePaymentMethodWhere } from '../settings/wallet-access/wallet-access';
import { PaymentsService } from './payments.service';
import { AccessLevel } from '@prisma/client';
import { Access } from '../staff-access/access.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @Audit('payment.create', 'Payment')
  @Access('contracts', AccessLevel.ACT)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() createPaymentDto: CreatePaymentDto,
    @IdempotencyKey(new ParseUUIDPipe({ optional: true })) idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { payment, replayed } = await this.paymentsService.create(
      user.tenantId,
      createPaymentDto,
      buildViewablePaymentMethodWhere(user),
      idempotencyKey,
    );
    if (replayed) {
      response.setHeader(IDEMPOTENT_REPLAYED_HEADER, 'true');
    }
    return payment;
  }

  @Get()
  @Access('contracts', AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: PaymentQueryDto) {
    return this.paymentsService.findAll(user.tenantId, query);
  }
}
