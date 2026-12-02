import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreatePaymentMethodTransactionDto } from './dto/create-payment-method-transaction.dto';
import { PaymentMethodSummaryQueryDto } from './dto/payment-method-summary-query.dto';
import { PaymentMethodTransactionQueryDto } from './dto/payment-method-transaction-query.dto';
import { PaymentMethodTransactionsService } from './payment-method-transactions.service';
import { WalletRoute } from './wallet-access/wallet-route.decorator';
import { AccessLevel } from '@prisma/client';
import { Access } from '../staff-access/access.decorator';

@Controller('settings/payment-methods/:paymentMethodId/transactions')
@WalletRoute()
export class PaymentMethodTransactionsController {
  constructor(private readonly paymentMethodTransactionsService: PaymentMethodTransactionsService) {}

  @Get()
  @Access('wallets', AccessLevel.VIEW)
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentMethodId') paymentMethodId: string,
    @Query() query: PaymentMethodTransactionQueryDto,
  ) {
    return this.paymentMethodTransactionsService.findAll(user, paymentMethodId, query);
  }

  @Get('summary')
  @Access('wallets', AccessLevel.VIEW)
  getMonthlySummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentMethodId') paymentMethodId: string,
    @Query() query: PaymentMethodSummaryQueryDto,
  ) {
    return this.paymentMethodTransactionsService.getMonthlySummary(user, paymentMethodId, query.month);
  }

  @Post()
  @Audit('paymentMethodTransaction.create', 'PaymentMethodTransaction')
  @Access('wallets', AccessLevel.ACT)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentMethodId') paymentMethodId: string,
    @Body() dto: CreatePaymentMethodTransactionDto,
  ) {
    return this.paymentMethodTransactionsService.create(user, paymentMethodId, dto);
  }
}
