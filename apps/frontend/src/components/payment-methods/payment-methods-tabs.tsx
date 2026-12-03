'use client';

import { Users, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { RouteTabs } from '@/components/shared/route-tabs';
import { routes } from '@/lib/routes';

export function PaymentMethodsTabs() {
  const t = useTranslations('paymentMethods');

  return (
    <RouteTabs
      tabs={[
        { href: routes.paymentMethods, label: t('walletsTab'), icon: Wallet },
        { href: routes.contacts, label: t('contactsTab'), icon: Users },
      ]}
    />
  );
}
