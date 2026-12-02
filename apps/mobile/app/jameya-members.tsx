import { useAuth } from '@/auth/auth-context';
import { CustomerDirectory } from '@/components/customers/customer-directory';
import { JameyaUnavailable } from '@/components/jameyas/jameya-unavailable';
import { useI18n } from '@/i18n/i18n-context';

export default function JameyaMembersScreen() {
  const { t } = useI18n();
  const { canUseJameyas } = useAuth();

  if (!canUseJameyas) {
    return <JameyaUnavailable title={t('jameyaMembers.title')} message={t('jameyas.notEnabled')} />;
  }

  return <CustomerDirectory kind="JAMEYA" />;
}
