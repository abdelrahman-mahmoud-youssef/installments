'use client';

import { useEffect } from 'react';
import { ModuleAccessGate } from '@/components/access/module-access-gate';
import { PageSkeleton } from '@/components/shared/page-skeleton';
import { useAccess } from '@/hooks/use-access';
import { useRouter } from '@/i18n/navigation';
import { routes } from '@/lib/routes';

export default function JameyasLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoading, isJameyaEnabled } = useAccess();
  const isShopWithoutJameyas = !isLoading && !isJameyaEnabled;

  useEffect(() => {
    if (isShopWithoutJameyas) {
      router.replace(routes.dashboard);
    }
  }, [isShopWithoutJameyas, router]);

  if (!isJameyaEnabled) {
    return <PageSkeleton />;
  }

  return <ModuleAccessGate module="jameyas">{children}</ModuleAccessGate>;
}
