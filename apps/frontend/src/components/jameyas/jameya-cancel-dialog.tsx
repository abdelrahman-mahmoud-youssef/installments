'use client';

import { XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useCancelJameya } from '@/hooks/use-jameyas';
import { ApiError } from '@/lib/api/client';
import { JameyaDetail } from '@/lib/api/jameyas';

export function JameyaCancelDialog({ jameya }: { jameya: JameyaDetail }) {
  const t = useTranslations('jameyas.detail');
  const cancelJameya = useCancelJameya(jameya.id);

  async function confirmCancel() {
    try {
      await cancelJameya.mutateAsync();
      toast.success(t('cancelled'));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('cancelError'));
    }
  }

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" className="shrink-0">
          <XCircle className="size-4" />
          {t('cancelJameya')}
        </Button>
      }
      title={t('cancelTitle')}
      description={t('cancelDescription', { name: jameya.name })}
      confirmLabel={t('cancelJameya')}
      destructive
      onConfirm={confirmCancel}
    />
  );
}
