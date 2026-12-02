import { ReactNode } from 'react';
import { useAuth } from '@/auth/auth-context';
import { AccessGate } from '@/components/ui/access-gate';
import { useI18n } from '@/i18n/i18n-context';
import { JameyaUnavailable } from './jameya-unavailable';

interface JameyaGateProps {
  allowed: boolean;
  title: string;
  children: ReactNode;
}

export function JameyaGate({ allowed, title, children }: JameyaGateProps) {
  const { t } = useI18n();
  const { isJameyaEnabled } = useAuth();
  if (!isJameyaEnabled) {
    return <JameyaUnavailable title={title} message={t('jameyas.notEnabled')} />;
  }
  return (
    <AccessGate allowed={allowed} title={title}>
      {children}
    </AccessGate>
  );
}
