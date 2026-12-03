'use client';

import { NoAccessState } from '@/components/shared/no-access-state';
import { PageSkeleton } from '@/components/shared/page-skeleton';
import { useAccess } from '@/hooks/use-access';
import type { AccessLevel, AccessModule } from '@/lib/access';

export function ModuleAccessGate({
  module,
  level = 'VIEW',
  children,
}: {
  module: AccessModule;
  level?: AccessLevel;
  children: React.ReactNode;
}) {
  const { isLoading, hasLevel } = useAccess();

  if (isLoading) {
    return <PageSkeleton />;
  }
  if (!hasLevel(module, level)) {
    return <NoAccessState />;
  }
  return children;
}
