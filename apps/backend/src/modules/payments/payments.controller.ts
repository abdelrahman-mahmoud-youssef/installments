import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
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
  create(@CurrentUser() user: AuthenticatedUser, @Body() createPaymentDto: CreatePaymentDto) {
    return this.paymentsService.create(user.tenantId, createPaymentDto, buildViewablePaymentMethodWhere(user));
  }

  @Get()
  @Access('contracts', AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: PaymentQueryDto) {
    return this.paymentsService.findAll(user.tenantId, query);
  }
}
