'use client';

import { AlertTriangle, CalendarClock, CalendarRange, FileText, FileWarning, Users, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MetricCard } from '@/components/shared/metric-card';
import { Money } from '@/components/shared/money';
import { Stagger, StaggerItem } from '@/components/shared/motion';
import { useAccess } from '@/hooks/use-access';
import type { AccessModule } from '@/lib/access';
import type { DashboardResponse } from '@/lib/api/dashboard';

interface DashboardMetric {
  id: string;
  module: AccessModule;
  card: React.ReactNode;
}

function useDashboardMetrics(data: DashboardResponse): DashboardMetric[] {
  const t = useTranslations('dashboard');
  return [
    {
      id: 'expectedToday',
      module: 'dashboard',
      card: (
        <MetricCard
          label={t('expectedToday')}
          value={<Money minorUnits={data.totalExpectedToday} />}
          icon={Wallet}
          tone="success"
          emphasis
        />
      ),
    },
    {
      id: 'dueToday',
      module: 'contracts',
      card: <MetricCard label={t('dueToday')} value={data.dueToday.length} icon={CalendarClock} tone="primary" />,
    },
    {
      id: 'overdue',
      module: 'contracts',
      card: (
        <MetricCard
          label={t('overdue')}
          value={data.overdue.length}
          icon={AlertTriangle}
          tone={data.overdue.length > 0 ? 'danger' : 'neutral'}
          emphasis={data.overdue.length > 0}
        />
      ),
    },
    {
      id: 'dueNext7Days',
      module: 'contracts',
      card: <MetricCard label={t('dueNext7Days')} value={data.dueNext7Days.length} icon={CalendarRange} tone="info" />,
    },
    {
      id: 'activeContracts',
      module: 'dashboard',
      card: <MetricCard label={t('activeContracts')} value={data.activeContracts} icon={FileText} tone="primary" />,
    },
    {
      id: 'totalCustomers',
      module: 'dashboard',
      card: <MetricCard label={t('totalCustomers')} value={data.totalCustomers} icon={Users} tone="neutral" />,
    },
    {
      id: 'overdueBalance',
      module: 'dashboard',
      card: (
        <MetricCard
          label={t('overdueBalance')}
          value={<Money minorUnits={data.overdueBalance} />}
          icon={AlertTriangle}
          tone={data.overdueBalance > 0 ? 'danger' : 'neutral'}
          emphasis={data.overdueBalance > 0}
        />
      ),
    },
    {
      id: 'pendingPaymentClaims',
      module: 'paymentClaims',
      card: (
        <MetricCard
          label={t('pendingPaymentClaims')}
          value={data.pendingPaymentClaims}
          icon={FileWarning}
          tone={data.pendingPaymentClaims > 0 ? 'warning' : 'neutral'}
        />
      ),
    },
  ];
}

export function DashboardMetrics({ data }: { data: DashboardResponse }) {
  const { canView } = useAccess();
  const visibleMetrics = useDashboardMetrics(data).filter((metric) => canView(metric.module));

  if (visibleMetrics.length === 0) {
    return null;
  }

  return (
    <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {visibleMetrics.map((metric) => (
        <StaggerItem key={metric.id}>{metric.card}</StaggerItem>
      ))}
    </Stagger>
  );
}
