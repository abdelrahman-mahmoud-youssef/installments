import { View } from 'react-native';
import { DashboardResponse } from '@/api/dashboard';
import { StatCard } from '@/components/ui/stat-card';
import { useI18n } from '@/i18n/i18n-context';
import { formatNumber } from '@/lib/format';
import { spacing } from '@/theme/tokens';

export function DueCountStats({ dashboard }: { dashboard: DashboardResponse }) {
  const { t, locale } = useI18n();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      <StatCard
        icon="today"
        label={t('dashboard.dueToday')}
        value={formatNumber(dashboard.dueToday.length, locale)}
        tone="warning"
      />
      <StatCard
        icon="time"
        label={t('dashboard.overdue')}
        value={formatNumber(dashboard.overdue.length, locale)}
        tone="danger"
      />
      <StatCard
        icon="calendar"
        label={t('dashboard.upcoming')}
        value={formatNumber(dashboard.dueNext7Days.length, locale)}
        tone="neutral"
      />
    </View>
  );
}
