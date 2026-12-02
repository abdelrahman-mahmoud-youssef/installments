import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { useDashboard, useSupportMessages } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { useCollapsingLargeTitle } from '@/navigation/use-collapsing-large-title';
import { formatNumber, isolateLtr } from '@/lib/format';
import { buildLegalUrl } from '@/lib/share-url';
import { countUnseenReplies } from '@/lib/support-replies';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

export default function MoreScreen() {
  const { user, isAdmin, canView, signOut } = useAuth();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const [signOutVisible, setSignOutVisible] = useState(false);
  const showsActivity = canView('activityLog');
  const showsOutreach = canView('adsAndOffers');
  const showsManage = isAdmin || showsActivity || showsOutreach;
  const showsClaims = canView('paymentClaims');
  const showsReports = canView('reports');
  const showsJameyas = canView('jameyas');
  const showsCollections = showsClaims || showsReports || showsJameyas;
  const pendingClaimCount = useDashboard(showsClaims).data?.pendingPaymentClaims ?? 0;
  const supportMessages = useSupportMessages();
  const unseenReplies = countUnseenReplies(supportMessages.data ?? []);
  const { headerOptions, largeTitle, scrollProps } = useCollapsingLargeTitle(t('more.title'));

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: spacing.xxxl }}
      {...scrollProps}
    >
      <Stack.Screen options={headerOptions} />
      <View style={{ paddingHorizontal: spacing.xl, gap: spacing.lg }}>
        {largeTitle}
        {user ? (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Avatar name={user.name} size={52} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyStrong">{user.name}</AppText>
                <AppText variant="caption" tone="muted">
                  {isolateLtr(user.email)}
                </AppText>
              </View>
              <Badge label={t(`more.role.${user.role}`)} tone={isAdmin ? 'primary' : 'neutral'} />
            </View>
          </Card>
        ) : null}

        {showsManage ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('more.manageSection')} />
            <Card>
              {isAdmin ? (
                <ListRow
                  icon="people-outline"
                  title={t('more.staff')}
                  onPress={() => router.push('/staff')}
                  showChevron
                />
              ) : null}
              {showsActivity ? (
                <ListRow
                  icon="time-outline"
                  title={t('more.activity')}
                  onPress={() => router.push('/activity')}
                  showChevron
                />
              ) : null}
              {showsOutreach ? (
                <ListRow
                  icon="pricetags-outline"
                  title={t('more.offers')}
                  onPress={() => router.push('/offers')}
                  showChevron
                />
              ) : null}
              {isAdmin ? (
                <>
                  <ListRow
                    icon="storefront-outline"
                    title={t('more.shop')}
                    onPress={() => router.push('/shop')}
                    showChevron
                  />
                  <ListRow
                    icon="notifications-outline"
                    title={t('more.notifications')}
                    onPress={() => router.push('/notifications')}
                    showChevron
                  />
                </>
              ) : null}
            </Card>
          </View>
        ) : null}

        {showsCollections ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('more.collectionsSection')} />
            <Card>
              {showsClaims ? (
                <ListRow
                  icon="receipt-outline"
                  title={t('more.paymentClaims')}
                  onPress={() => router.push('/payment-claims')}
                  trailing={
                    pendingClaimCount > 0 ? (
                      <Badge label={formatNumber(pendingClaimCount, locale)} tone="warning" />
                    ) : undefined
                  }
                  showChevron
                />
              ) : null}
              {showsReports ? (
                <ListRow
                  icon="bar-chart-outline"
                  title={t('more.reports')}
                  onPress={() => router.push('/reports')}
                  showChevron
                />
              ) : null}
              {showsJameyas ? (
                <>
                  <ListRow
                    icon="people-circle-outline"
                    title={t('more.jameyas')}
                    onPress={() => router.push('/jameyas')}
                    showChevron
                  />
                  <ListRow
                    icon="people-outline"
                    title={t('jameyaMembers.title')}
                    onPress={() => router.push('/jameya-members')}
                    showChevron
                  />
                </>
              ) : null}
            </Card>
          </View>
        ) : null}

        {showsOutreach ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('more.outreachSection')} />
            <Card>
              <ListRow
                icon="megaphone-outline"
                title={t('more.announcements')}
                onPress={() => router.push('/announcements')}
                showChevron
              />
            </Card>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('more.accountSection')} />
          <Card>
            <ListRow
              icon="shield-checkmark-outline"
              title={t('more.security')}
              onPress={() => router.push('/security')}
              showChevron
            />
            <ListRow
              icon="settings-outline"
              title={t('more.settings')}
              onPress={() => router.push('/settings')}
              showChevron
            />
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('more.helpSection')} />
          <Card>
            <ListRow
              icon="chatbubbles-outline"
              title={t('more.support')}
              onPress={() => router.push('/support')}
              trailing={
                unseenReplies > 0 ? <Badge label={formatNumber(unseenReplies, locale)} tone="danger" /> : undefined
              }
              showChevron
            />
            <ListRow
              icon="shield-checkmark-outline"
              title={t('more.privacyPolicy')}
              onPress={() => void Linking.openURL(buildLegalUrl('privacy', locale))}
              showChevron
            />
            <ListRow
              icon="document-text-outline"
              title={t('more.termsOfService')}
              onPress={() => void Linking.openURL(buildLegalUrl('terms', locale))}
              showChevron
            />
          </Card>
        </View>

        <Card>
          <ListRow
            icon="log-out-outline"
            title={t('more.signOut')}
            destructive
            onPress={() => setSignOutVisible(true)}
          />
        </Card>
      </View>

      <ConfirmSheet
        visible={signOutVisible}
        title={t('more.signOutTitle')}
        message={t('more.signOutConfirm')}
        confirmTitle={t('more.signOut')}
        destructive
        onConfirm={() => {
          setSignOutVisible(false);
          void signOut();
        }}
        onCancel={() => setSignOutVisible(false)}
      />
    </ScrollView>
  );
}
