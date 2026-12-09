'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormServerError } from '@/components/auth/form-server-error';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { verifyTwoFactor } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { TwoFactorCodeInput, twoFactorCodeSchema } from '@/lib/schemas/auth';

interface TwoFactorStepProps {
  challengeToken: string;
  onVerified: () => void;
}

export function TwoFactorStep({ challengeToken, onVerified }: TwoFactorStepProps) {
  const t = useTranslations('auth.login');
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<TwoFactorCodeInput>({
    resolver: zodResolver(twoFactorCodeSchema),
    defaultValues: { code: '' },
  });

  async function onSubmit(values: TwoFactorCodeInput) {
    setServerError(null);
    try {
      await verifyTwoFactor(challengeToken, values.code);
      onVerified();
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : t('genericError'));
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('twoFactorCodeLabel')}</FormLabel>
              <FormControl>
                <Input
                  inputSize="lg"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder={t('twoFactorCodePlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {serverError && <FormServerError message={serverError} />}
        <Button type="submit" size="xl" className="w-full" loading={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t('submitting') : t('twoFactorSubmit')}
        </Button>
      </form>
    </Form>
  );
}
