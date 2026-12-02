import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { AccessLevel, PaymentMethod, Role } from '@prisma/client';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
import { PaymentMethodsService, PaymentMethodWithUsage } from './payment-methods.service';
import { WalletRoute } from './wallet-access/wallet-route.decorator';
import { Access } from '../staff-access/access.decorator';

@Controller('settings/payment-methods')
@Roles(Role.ADMIN)
export class PaymentMethodsController {
  constructor(private readonly paymentMethodsService: PaymentMethodsService) {}

  @Get()
  @WalletRoute()
  @Access('wallets', AccessLevel.VIEW)
  listPaymentMethods(@CurrentUser() user: AuthenticatedUser): Promise<PaymentMethodWithUsage[]> {
    return this.paymentMethodsService.listPaymentMethods(user);
  }

  @Post()
  @Audit('paymentMethod.create', 'PaymentMethod')
  createPaymentMethod(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePaymentMethodDto,
  ): Promise<PaymentMethod> {
    return this.paymentMethodsService.createPaymentMethod(user.tenantId, dto);
  }

  @Patch(':id')
  @Audit('paymentMethod.update', 'PaymentMethod')
  updatePaymentMethod(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdatePaymentMethodDto,
  ): Promise<PaymentMethod> {
    return this.paymentMethodsService.updatePaymentMethod(user.tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit('paymentMethod.delete', 'PaymentMethod')
  deletePaymentMethod(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<void> {
    return this.paymentMethodsService.deletePaymentMethod(user.tenantId, id);
  }
}
