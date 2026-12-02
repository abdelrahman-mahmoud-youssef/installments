import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AccessLevel, Role } from '@prisma/client';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto';
import { CreateJameyaPaymentDto } from './dto/create-jameya-payment.dto';
import { CreateJameyaPayoutDto } from './dto/create-jameya-payout.dto';
import { CreateJameyaDto } from './dto/create-jameya.dto';
import { JameyaQueryDto } from './dto/jameya-query.dto';
import { UpdateJameyaStatusDto } from './dto/update-jameya-status.dto';
import { UpdateJameyaDto } from './dto/update-jameya.dto';
import { JameyaEnabledGuard } from './jameya-enabled.guard';
import { JameyaPaymentsService } from './jameya-payments.service';
import { JameyaPayoutsService } from './jameya-payouts.service';
import { JameyasService } from './jameyas.service';
import { Access } from '../staff-access/access.decorator';

@UseGuards(JameyaEnabledGuard)
@Controller('jameyas')
export class JameyasController {
  constructor(
    private readonly jameyasService: JameyasService,
    private readonly jameyaPaymentsService: JameyaPaymentsService,
    private readonly jameyaPayoutsService: JameyaPayoutsService,
  ) {}

  @Post()
  @Audit('jameya.create', 'Jameya')
  @Access('jameyas', AccessLevel.ACT)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateJameyaDto) {
    return this.jameyasService.create(user.tenantId, dto);
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @Access('jameyas', AccessLevel.ACT)
  preview(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateJameyaDto) {
    return this.jameyasService.preview(user.tenantId, dto);
  }

  @Get()
  @Access('jameyas', AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: JameyaQueryDto) {
    return this.jameyasService.findAll(user.tenantId, query);
  }

  @Get(':id')
  @Access('jameyas', AccessLevel.VIEW)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jameyasService.findOne(user.tenantId, id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @Audit('jameya.update', 'Jameya')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateJameyaDto) {
    return this.jameyasService.update(user.tenantId, id, dto);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @Audit('jameya.cancel', 'Jameya')
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() _dto: UpdateJameyaStatusDto) {
    return this.jameyasService.cancel(user.tenantId, id);
  }

  @Post(':id/payments')
  @Audit('jameyaPayment.create', 'Jameya')
  @Access('jameyas', AccessLevel.ACT)
  createPayment(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateJameyaPaymentDto) {
    return this.jameyaPaymentsService.create(user.tenantId, id, dto);
  }

  @Get(':id/payments')
  @Access('jameyas', AccessLevel.VIEW)
  findPayments(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Query() query: PaginationQueryDto) {
    return this.jameyaPaymentsService.findAll(user.tenantId, id, query);
  }

  @Post(':id/cycles/:cycleId/payouts')
  @Roles(Role.ADMIN, Role.STAFF)
  @Audit('jameyaPayout.create', 'Jameya')
  @Access('jameyas', AccessLevel.ACT, 'handOverJameyaPayout')
  createPayout(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('cycleId') cycleId: string,
    @Body() dto: CreateJameyaPayoutDto,
  ) {
    return this.jameyaPayoutsService.create(user.tenantId, id, cycleId, dto);
  }
}
