import { useI18n } from '@/i18n/i18n-context';
import { EmptyState } from './empty-state';

export function NoAccessState() {
  const { t } = useI18n();
  return <EmptyState icon="lock-closed-outline" title={t('access.noAccessTitle')} message={t('access.noAccessMessage')} />;
}
