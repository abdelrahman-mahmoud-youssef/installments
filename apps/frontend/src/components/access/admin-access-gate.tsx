'use client';

import { NoAccessState } from '@/components/shared/no-access-state';
import { PageSkeleton } from '@/components/shared/page-skeleton';
import { useAccess } from '@/hooks/use-access';

export function AdminAccessGate({ children }: { children: React.ReactNode }) {
  const { isLoading, isAdmin } = useAccess();

  if (isLoading) {
    return <PageSkeleton />;
  }
  if (!isAdmin) {
    return <NoAccessState />;
  }
  return children;
}
