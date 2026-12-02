import { useAuth } from '@/auth/auth-context';
import { CustomerDirectory } from '@/components/customers/customer-directory';
import { JameyaGate } from '@/components/jameyas/jameya-gate';
import { useI18n } from '@/i18n/i18n-context';

export default function JameyaMembersScreen() {
  const { t } = useI18n();
  const { canView } = useAuth();
  return (
    <JameyaGate allowed={canView('jameyas')} title={t('jameyaMembers.title')}>
      <CustomerDirectory kind="JAMEYA" />
    </JameyaGate>
  );
}
