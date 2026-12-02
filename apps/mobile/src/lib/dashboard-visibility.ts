import type { AccessModule } from '@/api/auth';
import type { DashboardResponse } from '@/api/dashboard';

export function visibleDashboard(
  dashboard: DashboardResponse,
  canView: (module: AccessModule) => boolean,
): DashboardResponse {
  const showsWork = canView('contracts');
  const showsFigures = canView('dashboard');
  return {
    dueToday: showsWork ? dashboard.dueToday : [],
    overdue: showsWork ? dashboard.overdue : [],
    dueNext7Days: showsWork ? dashboard.dueNext7Days : [],
    recentPayments: showsWork ? dashboard.recentPayments : [],
    totalExpectedToday: showsFigures ? dashboard.totalExpectedToday : 0,
    totalCustomers: showsFigures ? dashboard.totalCustomers : 0,
    activeContracts: showsFigures ? dashboard.activeContracts : 0,
    overdueBalance: showsFigures ? dashboard.overdueBalance : 0,
    pendingPaymentClaims: canView('paymentClaims') ? dashboard.pendingPaymentClaims : 0,
  };
}
