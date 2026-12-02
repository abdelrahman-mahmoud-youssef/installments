import { Stack, useRouter } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { DashboardSummaryStats } from '@/components/dashboard/dashboard-summary-stats';
import { DueCountStats } from '@/components/dashboard/due-count-stats';
import { PendingClaimsCard } from '@/components/dashboard/pending-claims-card';
import { TodaysWork } from '@/components/dashboard/todays-work';
import { useWorkShortcuts, WorkShortcuts } from '@/components/dashboard/work-shortcuts';
import { SubscriptionRenewalCard } from '@/components/subscription/subscription-renewal-card';
import { AppText } from '@/components/ui/app-text';
import { ErrorState } from '@/components/ui/error-state';
import { DataFreshness } from '@/components/ui/data-freshness';
import { NoAccessState } from '@/components/ui/no-access-state';
import { SkeletonCardList } from '@/components/ui/skeleton';
import { useDashboard } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { useCollapsingLargeTitle } from '@/navigation/use-collapsing-large-title';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

export default function DashboardScreen() {
  const { user, canView } = useAuth();
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const showsWork = canView('contracts');
  const showsFigures = canView('dashboard');
  const showsClaims = canView('paymentClaims');
  const needsDashboard = showsWork || showsFigures || showsClaims;
  const shortcuts = useWorkShortcuts();
  const showsShortcuts = !showsWork && shortcuts.length > 0;
  const hasNothingToShow = !needsDashboard && shortcuts.length === 0;
  const { data, dataUpdatedAt, isPending, isError, error, refetch, isRefetching } = useDashboard(needsDashboard);
  const { headerOptions, largeTitle, scrollProps } = useCollapsingLargeTitle(t('dashboard.title'));

  const openContract = (contractId: string) => router.push(`/contract/${contractId}`);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: spacing.xxxl }}
      refreshControl={
        needsDashboard ? (
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.textMuted} />
        ) : undefined
      }
      {...scrollProps}
    >
      <Stack.Screen options={headerOptions} />
      <View style={{ paddingHorizontal: spacing.xl, gap: spacing.xl }}>
        {largeTitle}
        {user ? (
          <AppText variant="caption" tone="muted">
            {t('dashboard.greeting', { name: user.name })}
          </AppText>
        ) : null}
        <SubscriptionRenewalCard />
        {!needsDashboard ? null : isPending ? (
          <SkeletonCardList count={4} />
        ) : !data ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <>
            <DataFreshness updatedAt={dataUpdatedAt} hasRefreshFailed={isError} />
            {showsFigures ? <DashboardSummaryStats dashboard={data} /> : null}
            {showsWork ? <DueCountStats dashboard={data} /> : null}
            {showsClaims && data.pendingPaymentClaims > 0 ? (
              <PendingClaimsCard count={data.pendingPaymentClaims} onPress={() => router.push('/payment-claims')} />
            ) : null}
            {showsWork ? <TodaysWork dashboard={data} onOpenContract={openContract} /> : null}
          </>
        )}
        {showsShortcuts ? <WorkShortcuts shortcuts={shortcuts} /> : null}
        {hasNothingToShow ? <NoAccessState /> : null}
      </View>
    </ScrollView>
  );
}
