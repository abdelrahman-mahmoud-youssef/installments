import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { CustomerDuplicatesQueryDto } from './dto/customer-duplicates-query.dto';
import { CustomerNotificationQueryDto } from './dto/customer-notification-query.dto';
import { CustomerQueryDto } from './dto/customer-query.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { AccessLevel } from '@prisma/client';
import { CustomerAccess } from '../staff-access/access.decorator';
import { allowedCustomerKinds, withoutHiddenContracts } from '../staff-access/access-filters';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @Audit('customer.create', 'Customer')
  @CustomerAccess(AccessLevel.ACT)
  create(@CurrentUser() user: AuthenticatedUser, @Body() createCustomerDto: CreateCustomerDto) {
    return this.customersService.create(user.tenantId, createCustomerDto);
  }

  @Get()
  @CustomerAccess(AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: CustomerQueryDto) {
    return this.customersService.findAll(user.tenantId, query, allowedCustomerKinds(user));
  }

  @Get('duplicates')
  @CustomerAccess(AccessLevel.VIEW)
  findDuplicates(@CurrentUser() user: AuthenticatedUser, @Query() query: CustomerDuplicatesQueryDto) {
    return this.customersService.findDuplicates(user.tenantId, query, allowedCustomerKinds(user));
  }

  @Get(':id')
  @CustomerAccess(AccessLevel.VIEW)
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return withoutHiddenContracts(user, await this.customersService.findOne(user.tenantId, id));
  }

  @Get(':id/notifications')
  @CustomerAccess(AccessLevel.VIEW)
  getNotificationHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: CustomerNotificationQueryDto,
  ) {
    return this.customersService.getNotificationHistory(user.tenantId, id, query);
  }

  @Patch(':id')
  @Audit('customer.update', 'Customer')
  @CustomerAccess(AccessLevel.ACT)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateCustomerDto: UpdateCustomerDto,
  ) {
    return this.customersService.update(user.tenantId, id, updateCustomerDto);
  }

  @Patch(':id/restore')
  @Audit('customer.restore', 'Customer')
  @CustomerAccess(AccessLevel.ACT)
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.customersService.restore(user.tenantId, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit('customer.delete', 'Customer')
  @CustomerAccess(AccessLevel.ACT, 'deleteCustomer')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.customersService.remove(user.tenantId, id);
  }
}
