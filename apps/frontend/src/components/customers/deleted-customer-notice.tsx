'use client';

import { ArchiveRestore, Loader2, UserRoundX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/hooks/use-access';
import { useRestoreCustomer } from '@/hooks/use-customers';
import { ApiError } from '@/lib/api/client';
import type { CustomerKind } from '@/lib/enums';

export function DeletedCustomerNotice({ customerId, kind }: { customerId: string; kind: CustomerKind }) {
  const t = useTranslations('customers');
  const restoreCustomer = useRestoreCustomer();
  const { canActOnCustomerKind } = useAccess();

  async function restore() {
    try {
      await restoreCustomer.mutateAsync(customerId);
      toast.success(t('restored'));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('restoreError'));
    }
  }

  return (
    <Alert>
      <UserRoundX />
      <div className="flex flex-wrap items-center justify-between gap-3 group-has-[>svg]/alert:col-start-2">
        <AlertTitle>{t('detail.deletedNotice')}</AlertTitle>
        {canActOnCustomerKind(kind) && (
          <Button type="button" size="sm" variant="outline" disabled={restoreCustomer.isPending} onClick={restore}>
            {restoreCustomer.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArchiveRestore className="size-4" />
            )}
            {t('detail.restore')}
          </Button>
        )}
      </div>
    </Alert>
  );
}
