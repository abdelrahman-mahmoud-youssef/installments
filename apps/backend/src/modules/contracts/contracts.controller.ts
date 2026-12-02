import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { AccessLevel, Role } from '@prisma/client';
import { Audit } from '../../common/decorators/audit.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ContractsService } from './contracts.service';
import { ContractQueryDto } from './dto/contract-query.dto';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractStatusDto } from './dto/update-contract-status.dto';
import { UpdateContractTagDto } from './dto/update-contract-tag.dto';
import { Access } from '../staff-access/access.decorator';
import { withNameOnlyCustomer } from '../staff-access/access-filters';

@Controller('contracts')
export class ContractsController {
  constructor(private readonly contractsService: ContractsService) {}

  @Post()
  @Audit('contract.create', 'Contract')
  @Access('contracts', AccessLevel.ACT)
  create(@CurrentUser() user: AuthenticatedUser, @Body() createContractDto: CreateContractDto) {
    return this.contractsService.create(user.tenantId, createContractDto);
  }

  @Get()
  @Access('contracts', AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: ContractQueryDto) {
    return this.contractsService.findAll(user.tenantId, query);
  }

  @Get('tags')
  @Roles(Role.ADMIN)
  findTags(@CurrentUser() user: AuthenticatedUser) {
    return this.contractsService.findDistinctTags(user.tenantId);
  }

  @Get(':id')
  @Access('contracts', AccessLevel.VIEW)
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return withNameOnlyCustomer(user, await this.contractsService.findOne(user.tenantId, id));
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.STAFF)
  @Audit('contract.cancel', 'Contract')
  @Access('contracts', AccessLevel.ACT, 'cancelContract')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateContractStatusDto: UpdateContractStatusDto,
  ) {
    return this.contractsService.cancel(user.tenantId, id);
  }

  @Patch(':id/tag')
  @Roles(Role.ADMIN)
  @Audit('contract.updateTag', 'Contract')
  updateTag(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateContractTagDto: UpdateContractTagDto,
  ) {
    return this.contractsService.updateTag(user.tenantId, id, updateContractTagDto.tag?.trim() || null);
  }
}
