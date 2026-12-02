import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ApproveClaimDto } from './dto/approve-claim.dto';
import { DeclineClaimDto } from './dto/decline-claim.dto';
import { PaymentClaimQueryDto } from './dto/payment-claim-query.dto';
import { PaymentClaimsService } from './payment-claims.service';
import { AccessLevel } from '@prisma/client';
import { Access } from '../staff-access/access.decorator';

@Controller('payment-claims')
export class PaymentClaimsController {
  constructor(private readonly paymentClaimsService: PaymentClaimsService) {}

  @Get()
  @Access('paymentClaims', AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: PaymentClaimQueryDto) {
    return this.paymentClaimsService.findAll(user.tenantId, query);
  }

  @Patch(':id/approve')
  @Audit('paymentClaim.approve', 'PaymentClaim')
  @Access('paymentClaims', AccessLevel.ACT)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ApproveClaimDto,
  ) {
    return this.paymentClaimsService.approve(user.tenantId, user.userId, id, dto);
  }

  @Patch(':id/decline')
  @Audit('paymentClaim.decline', 'PaymentClaim')
  @Access('paymentClaims', AccessLevel.ACT)
  decline(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: DeclineClaimDto,
  ) {
    return this.paymentClaimsService.decline(user.tenantId, user.userId, id, dto);
  }
}
