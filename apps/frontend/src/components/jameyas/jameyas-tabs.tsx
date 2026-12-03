'use client';

import { HandCoins, UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { RouteTabs } from '@/components/shared/route-tabs';
import { routes } from '@/lib/routes';

export function JameyasTabs() {
  const t = useTranslations('jameyas');

  return (
    <RouteTabs
      tabs={[
        { href: routes.jameyas, label: t('jameyasTab'), icon: HandCoins },
        { href: routes.jameyaMembers, label: t('membersTab'), icon: UsersRound },
      ]}
    />
  );
}
