'use client';

import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/shared/empty-state';
import { Section } from '@/components/shared/section';

export function NoAccessState() {
  const t = useTranslations('common');
  return (
    <Section>
      <EmptyState icon={Lock} title={t('noAccessTitle')} description={t('noAccessDescription')} />
    </Section>
  );
}
