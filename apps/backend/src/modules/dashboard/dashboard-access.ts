import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { canSee } from '../staff-access/access-filters';
import { DashboardResponse } from './dashboard.service';

export function filterDashboardForUser(user: AuthenticatedUser, dashboard: DashboardResponse): DashboardResponse {
  const showWork = canSee(user, 'contracts');
  const showFigures = canSee(user, 'dashboard');
  return {
    dueToday: showWork ? dashboard.dueToday : [],
    overdue: showWork ? dashboard.overdue : [],
    dueNext7Days: showWork ? dashboard.dueNext7Days : [],
    recentPayments: showWork ? dashboard.recentPayments : [],
    totalExpectedToday: showFigures ? dashboard.totalExpectedToday : 0,
    totalCustomers: showFigures ? dashboard.totalCustomers : 0,
    activeContracts: showFigures ? dashboard.activeContracts : 0,
    overdueBalance: showFigures ? dashboard.overdueBalance : 0,
    pendingPaymentClaims: canSee(user, 'paymentClaims') ? dashboard.pendingPaymentClaims : 0,
  };
}
