import { Controller, Get, Query } from '@nestjs/common';
import { AccessLevel, Role } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditLogService } from './audit-log.service';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import { Access } from '../staff-access/access.decorator';
import { visibleAuditLogWhere } from './audit-access';

@Controller('audit-logs')
@Roles(Role.ADMIN)
export class AuditController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @Roles(Role.ADMIN, Role.STAFF)
  @Access('activityLog', AccessLevel.VIEW)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: AuditLogQueryDto) {
    return this.auditLogService.findAll(user.tenantId, query, visibleAuditLogWhere(user));
  }
}
