import { DashboardResponse } from '@/api/dashboard';
import { useI18n } from '@/i18n/i18n-context';
import { InstallmentSection } from './installment-section';
import { RecentPaymentsSection } from './recent-payments-section';
import { UpcomingCollectionsChart } from './upcoming-collections-chart';

interface TodaysWorkProps {
  dashboard: DashboardResponse;
  onOpenContract: (contractId: string) => void;
}

export function TodaysWork({ dashboard, onOpenContract }: TodaysWorkProps) {
  const { t } = useI18n();
  return (
    <>
      <UpcomingCollectionsChart installments={dashboard.dueNext7Days} />
      <InstallmentSection
        title={t('dashboard.overdue')}
        installments={dashboard.overdue}
        emptyMessage={t('dashboard.emptyOverdue')}
        showDueDate
        onOpenContract={onOpenContract}
      />
      <InstallmentSection
        title={t('dashboard.dueToday')}
        installments={dashboard.dueToday}
        emptyMessage={t('dashboard.emptyDueToday')}
        showDueDate={false}
        onOpenContract={onOpenContract}
      />
      <InstallmentSection
        title={t('dashboard.upcoming')}
        installments={dashboard.dueNext7Days}
        emptyMessage={t('dashboard.emptyUpcoming')}
        showDueDate
        onOpenContract={onOpenContract}
      />
      <RecentPaymentsSection payments={dashboard.recentPayments} onOpenContract={onOpenContract} />
    </>
  );
}
