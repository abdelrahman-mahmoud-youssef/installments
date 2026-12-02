import { useAuth } from '@/auth/auth-context';
import { CustomerDirectory } from '@/components/customers/customer-directory';
import { AccessGate } from '@/components/ui/access-gate';
import { useI18n } from '@/i18n/i18n-context';

export default function CustomersScreen() {
  const { t } = useI18n();
  const { canView } = useAuth();
  return (
    <AccessGate allowed={canView('customers')} title={t('customers.title')}>
      <CustomerDirectory kind="CONTRACT" />
    </AccessGate>
  );
}
