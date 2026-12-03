'use client';

import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { SegmentedChoice } from '@/components/shared/segmented-choice';
import { FormField, FormItem, FormLabel } from '@/components/ui/form';
import type { StaffAccessInput, StaffWalletScope } from '@/lib/schemas/staff';
import { StaffWalletChecklist } from './staff-wallet-checklist';

export function StaffWalletScopeFields({
  control,
  scope,
}: {
  control: Control<StaffAccessInput>;
  scope: StaffWalletScope;
}) {
  const t = useTranslations('staff');

  return (
    <div className="space-y-3">
      <FormField
        control={control}
        name="walletAccess"
        render={({ field }) => (
          <FormItem className="gap-2">
            <FormLabel>{t('access.walletScope')}</FormLabel>
            <SegmentedChoice
              value={field.value}
              onChange={field.onChange}
              label={t('access.walletScope')}
              options={[
                { value: 'ALL', label: t('allWallets') },
                { value: 'SELECTED', label: t('selectedWallets') },
              ]}
            />
          </FormItem>
        )}
      />
      {scope === 'SELECTED' && (
        <FormField
          control={control}
          name="paymentMethodIds"
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>{t('chooseWallets')}</FormLabel>
              <StaffWalletChecklist selectedIds={field.value} onChange={field.onChange} />
              {fieldState.error && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {t('selectAtLeastOneWallet')}
                </p>
              )}
            </FormItem>
          )}
        />
      )}
    </div>
  );
}
