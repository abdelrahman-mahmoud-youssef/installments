import { Controller, Get } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';
import { AnyStaff } from '../staff-access/access.decorator';
import { filterDashboardForUser } from './dashboard-access';

@AnyStaff()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  async getDashboard(@CurrentUser() user: AuthenticatedUser) {
    return filterDashboardForUser(user, await this.dashboardService.getDashboard(user.tenantId));
  }
}
