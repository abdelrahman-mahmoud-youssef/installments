import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AccessModule } from '@/api/auth';
import { useAuth } from '@/auth/auth-context';
import { Card } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { useI18n } from '@/i18n/i18n-context';
import { spacing } from '@/theme/tokens';

export interface WorkShortcut {
  module: AccessModule;
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: string;
  path: string;
}

const WORK_SHORTCUTS: readonly WorkShortcut[] = [
  { module: 'customers', icon: 'people-outline', titleKey: 'tabs.customers', path: '/customers' },
  { module: 'contracts', icon: 'document-text-outline', titleKey: 'tabs.contracts', path: '/contracts' },
  { module: 'paymentClaims', icon: 'receipt-outline', titleKey: 'more.paymentClaims', path: '/payment-claims' },
  { module: 'jameyas', icon: 'people-circle-outline', titleKey: 'more.jameyas', path: '/jameyas' },
  { module: 'jameyas', icon: 'people-outline', titleKey: 'jameyaMembers.title', path: '/jameya-members' },
  { module: 'wallets', icon: 'wallet-outline', titleKey: 'tabs.wallets', path: '/wallets' },
  { module: 'reports', icon: 'bar-chart-outline', titleKey: 'more.reports', path: '/reports' },
  { module: 'adsAndOffers', icon: 'megaphone-outline', titleKey: 'more.announcements', path: '/announcements' },
  { module: 'adsAndOffers', icon: 'pricetags-outline', titleKey: 'more.offers', path: '/offers' },
  { module: 'activityLog', icon: 'time-outline', titleKey: 'more.activity', path: '/activity' },
];

export function useWorkShortcuts(): WorkShortcut[] {
  const { canView } = useAuth();
  return WORK_SHORTCUTS.filter((shortcut) => canView(shortcut.module));
}

export function WorkShortcuts({ shortcuts }: { shortcuts: WorkShortcut[] }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t('access.yourWork')} />
      <Card>
        {shortcuts.map((shortcut) => (
          <ListRow
            key={shortcut.path}
            icon={shortcut.icon}
            title={t(shortcut.titleKey)}
            onPress={() => router.push(shortcut.path)}
            showChevron
          />
        ))}
      </Card>
    </View>
  );
}
