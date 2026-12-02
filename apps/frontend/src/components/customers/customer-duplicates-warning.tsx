'use client';

import { Loader2, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CUSTOMER_FORM_COPY_KEYS } from '@/components/customers/customer-form-copy';
import type { CustomerDuplicate } from '@/lib/api/customers';
import type { CustomerKind } from '@/lib/enums';

export function CustomerDuplicatesWarning({
  kind,
  duplicates,
  pendingCustomerId,
  disabled,
  onUse,
}: {
  kind: CustomerKind;
  duplicates: CustomerDuplicate[];
  pendingCustomerId: string | null;
  disabled: boolean;
  onUse?: (duplicate: CustomerDuplicate) => void;
}) {
  const t = useTranslations('customers.form');
  const copyKeys = CUSTOMER_FORM_COPY_KEYS[kind];

  return (
    <Alert>
      <TriangleAlert className="text-warning" />
      <AlertTitle>{t(copyKeys.duplicateTitle)}</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>{t('duplicateDescription')}</p>
        <ul className="space-y-2">
          {duplicates.map((duplicate) => {
            const isDeleted = duplicate.status === 'DELETED';
            return (
              <li
                key={duplicate.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-foreground">{duplicate.name}</span>
                    {isDeleted && <Badge variant="secondary">{t('duplicateDeleted')}</Badge>}
                  </div>
                  <div className="text-xs">
                    <span dir="ltr" className="tabular-nums">
                      {duplicate.phone}
                    </span>
                  </div>
                </div>
                {onUse && (
                  <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onUse(duplicate)}>
                    {pendingCustomerId === duplicate.id && <Loader2 className="size-4 animate-spin" />}
                    {isDeleted ? t('restoreAndUse') : t(copyKeys.useExisting)}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
