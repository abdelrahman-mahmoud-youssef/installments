import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { JameyaCycle, JameyaMember } from '@/api/jameyas';
import { useAuth } from '@/auth/auth-context';
import { JameyaActions } from '@/components/jameyas/jameya-actions';
import { JameyaCollectSheet } from '@/components/jameyas/jameya-collect-sheet';
import { JameyaCurrentTurnCard } from '@/components/jameyas/jameya-current-turn-card';
import { JameyaGate } from '@/components/jameyas/jameya-gate';
import { JameyaMemberSheet } from '@/components/jameyas/jameya-member-sheet';
import { JameyaMembersStatements } from '@/components/jameyas/jameya-members-statements';
import { JameyaMembersGrid } from '@/components/jameyas/jameya-members-grid';
import { JameyaPaymentSheet } from '@/components/jameyas/jameya-payment-sheet';
import { JameyaPaymentsList } from '@/components/jameyas/jameya-payments-list';
import { JameyaPayoutSheet } from '@/components/jameyas/jameya-payout-sheet';
import { JameyaTurnMembers } from '@/components/jameyas/jameya-turn-members';
import { JameyaTurnsList } from '@/components/jameyas/jameya-turns-list';
import { JameyaUnpaidMembers } from '@/components/jameyas/jameya-unpaid-members';
import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataFreshness } from '@/components/ui/data-freshness';
import { DetailFallback } from '@/components/ui/detail-fallback';
import { FloatingActionBar } from '@/components/ui/floating-action-bar';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useJameya } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { formatMoney, formatNumber } from '@/lib/format';
import { findCurrentTurn } from '@/lib/jameya';
import { useTheme } from '@/theme/theme-context';
import { floatingActionClearance, spacing } from '@/theme/tokens';

type DetailTab = 'current' | 'details';

type OpenSheet = 'payment' | 'payout' | 'grid' | 'payments' | null;

export default function JameyaDetailScreen() {
  const { t } = useI18n();
  const { canView } = useAuth();
  return (
    <JameyaGate allowed={canView('jameyas')} title={t('jameyas.title')}>
      <JameyaDetailContent />
    </JameyaGate>
  );
}

function JameyaDetailContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { isAdmin, canAct, can } = useAuth();
  const canRecord = canAct('jameyas');
  const canHandOver = canRecord && can('handOverJameyaPayout');
  const { data, dataUpdatedAt, isPending, isError, error, refetch, isRefetching } = useJameya(id);
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const [payoutTarget, setPayoutTarget] = useState<{ cycle: JameyaCycle; customerId: string } | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [tab, setTab] = useState<DetailTab>('current');
  const [collectMember, setCollectMember] = useState<JameyaMember | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeSheet = () => setOpenSheet(null);

  if (!data) {
    return (
      <DetailFallback
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        notFoundIcon="people-circle-outline"
        notFoundTitle={t('jameyas.detail.notFound')}
      />
    );
  }

  const currentTurn = findCurrentTurn(data);
  const canRecordPayment =
    canRecord && data.status === 'ACTIVE' && data.members.some((member) => member.remainingAmount > 0);

  const startPayout = (cycle: JameyaCycle, customerId: string) => {
    setPayoutTarget({ cycle, customerId });
    setOpenSheet('payout');
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: data.name,
          headerRight: isAdmin
            ? () => (
                <PressableScale
                  onPress={() => setIsMenuOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('jameyas.detail.moreActions')}
                  hitSlop={spacing.sm}
                >
                  <Ionicons name="ellipsis-horizontal-circle" size={26} color={colors.primary} />
                </PressableScale>
              )
            : undefined,
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing.xxxl + floatingActionClearance }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.textMuted} />
        }
      >
        <DataFreshness updatedAt={dataUpdatedAt} hasRefreshFailed={isError} />
        <AppText variant="caption" tone="muted">
          {t('jameyas.detail.headerLine', {
            members: formatNumber(data.members.length, locale),
            share: formatMoney(data.shareAmount, locale),
            period: t(`jameyas.detail.period.${data.recurrenceType}`),
            pot: formatMoney(data.potAmount, locale),
          })}
        </AppText>

        {data.status === 'CANCELLED' ? (
          <Card style={{ backgroundColor: colors.surfaceMuted, borderColor: colors.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Ionicons name="close-circle-outline" size={22} color={colors.textMuted} />
              <AppText variant="bodyStrong" tone="muted" style={{ flex: 1 }}>
                {t('jameyas.detail.cancelledNotice')}
              </AppText>
            </View>
          </Card>
        ) : null}

        <SegmentedControl
          options={[
            { value: 'current', label: t('jameyas.detail.tabs.current'), icon: 'cash-outline' },
            { value: 'details', label: t('jameyas.detail.tabs.details'), icon: 'list-outline' },
          ]}
          selected={tab}
          onSelect={setTab}
        />

        {tab === 'current' ? (
          <>
            <View style={{ gap: spacing.md }}>
              <SectionHeader title={t(`jameyas.detail.currentTitle.${data.recurrenceType}`)} />
              <JameyaCurrentTurnCard jameya={data} canManage={canHandOver} onHandOver={startPayout} />
            </View>
            {currentTurn ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t('jameyas.detail.turnMembersTitle')} />
                <Card>
                  <JameyaTurnMembers
                    jameya={data}
                    cycle={currentTurn}
                    onOpenMember={setMemberId}
                    onCollect={canRecord && data.status === 'ACTIVE' ? setCollectMember : undefined}
                  />
                </Card>
              </View>
            ) : null}
          </>
        ) : (
          <>
            <View style={{ gap: spacing.md }}>
              <SectionHeader title={t('jameyas.detail.unpaidTitle')} />
              <JameyaUnpaidMembers jameya={data} onOpenMember={setMemberId} />
            </View>

            <View style={{ gap: spacing.md }}>
              <SectionHeader title={t('jameyas.detail.turnsTitle')} />
              <JameyaTurnsList
                jameya={data}
                canManage={canHandOver}
                onHandOver={startPayout}
                onOpenMember={setMemberId}
              />
            </View>

            <View style={{ gap: spacing.md }}>
              <SectionHeader title={t('jameyas.detail.membersTitle')} />
              <JameyaMembersStatements jameya={data} onOpenMember={setMemberId} />
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Button
                variant="ghost"
                icon="grid-outline"
                title={t('jameyas.detail.fullTable')}
                onPress={() => setOpenSheet('grid')}
              />
              <Button
                variant="ghost"
                icon="receipt-outline"
                title={t('jameyas.detail.allPayments')}
                onPress={() => setOpenSheet('payments')}
              />
            </View>
          </>
        )}
      </ScrollView>

      {canRecordPayment ? (
        <FloatingActionBar>
          <Button
            variant="glass"
            title={t('jameyas.detail.recordPayment')}
            icon="add-circle-outline"
            onPress={() => setOpenSheet('payment')}
          />
        </FloatingActionBar>
      ) : null}

      <BottomSheet visible={openSheet === 'grid'} onClose={closeSheet} title={t('jameyas.detail.fullTable')}>
        <JameyaMembersGrid jameya={data} />
      </BottomSheet>
      <BottomSheet visible={openSheet === 'payments'} onClose={closeSheet} title={t('jameyas.detail.allPayments')}>
        <JameyaPaymentsList jameya={data} />
      </BottomSheet>
      <JameyaMemberSheet jameya={data} customerId={memberId} onClose={() => setMemberId(null)} />
      <JameyaCollectSheet jameya={data} member={collectMember} onClose={() => setCollectMember(null)} />
      <JameyaPaymentSheet visible={openSheet === 'payment'} jameya={data} onClose={closeSheet} />
      {canHandOver ? (
        <JameyaPayoutSheet
          visible={openSheet === 'payout'}
          jameya={data}
          cycle={payoutTarget?.cycle ?? null}
          holderId={payoutTarget?.customerId ?? null}
          onClose={closeSheet}
        />
      ) : null}
      {isAdmin ? (
        <JameyaActions jameya={data} isMenuOpen={isMenuOpen} onMenuClose={() => setIsMenuOpen(false)} />
      ) : null}
    </>
  );
}
