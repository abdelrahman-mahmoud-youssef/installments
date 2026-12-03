'use client';

import { AlertTriangle, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DashboardMetrics } from '@/components/dashboard/dashboard-metrics';
import { TodaysWork } from '@/components/dashboard/todays-work';
import { WorkShortcuts } from '@/components/dashboard/work-shortcuts';
import { EmptyState } from '@/components/shared/empty-state';
import { FadeIn } from '@/components/shared/motion';
import { PageHeader } from '@/components/shared/page-header';
import { Section } from '@/components/shared/section';
import { MetricsSkeleton, PanelSkeleton } from '@/components/shared/skeletons';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/hooks/use-access';
import { useDashboard } from '@/hooks/use-dashboard';
import { Link } from '@/i18n/navigation';
import { routes } from '@/lib/routes';

export default function DashboardPage() {
  const t = useTranslations('dashboard');
  const tCommon = useTranslations('common');
  const { data, isLoading, isError } = useDashboard();
  const { isLoading: isLoadingAccess, canView, canAct } = useAccess();

  const header = (
    <PageHeader
      title={t('title')}
      description={t('subtitle')}
      actions={
        canAct('contracts') && (
          <Button render={<Link href={routes.newContract} />}>
            <Plus className="size-4" />
            {t('newContract')}
          </Button>
        )
      }
    />
  );

  if (isLoading || isLoadingAccess) {
    return (
      <div className="space-y-6">
        {header}
        <MetricsSkeleton count={8} />
        <div className="grid gap-5 lg:grid-cols-3">
          <PanelSkeleton className="lg:col-span-2" />
          <PanelSkeleton />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        {header}
        <Section>
          <EmptyState icon={AlertTriangle} title={t('loadError')} description={tCommon('tryAgain')} />
        </Section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <FadeIn>{header}</FadeIn>
      <DashboardMetrics data={data} />
      {canView('contracts') ? <TodaysWork data={data} /> : <WorkShortcuts />}
    </div>
  );
}
