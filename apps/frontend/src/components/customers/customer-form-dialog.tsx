'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ImageUploadSlot } from '@/components/shared/image-upload-slot';
import { PhoneInput } from '@/components/shared/phone-input';
import { CUSTOMER_FORM_COPY_KEYS } from '@/components/customers/customer-form-copy';
import { CustomerDuplicatesWarning } from '@/components/customers/customer-duplicates-warning';
import { useFindCustomerDuplicates, useRestoreCustomer } from '@/hooks/use-customers';
import { ApiError } from '@/lib/api/client';
import { Customer, CustomerCreateInput, CustomerDuplicate } from '@/lib/api/customers';
import { CustomerKind } from '@/lib/enums';
import { CustomerInput, customerSchema } from '@/lib/schemas/customer';

export interface ExistingCustomer {
  id: string;
  name: string;
  phone: string;
}

export function CustomerFormDialog({
  trigger,
  kind,
  customer,
  onSubmit,
  onUseExisting,
}: {
  trigger: React.ReactElement;
  kind: CustomerKind;
  customer?: Customer;
  onSubmit: (input: CustomerCreateInput) => Promise<unknown>;
  onUseExisting?: (customer: ExistingCustomer) => void;
}) {
  const t = useTranslations('customers.form');
  const copyKeys = CUSTOMER_FORM_COPY_KEYS[kind];
  const tCustomers = useTranslations('customers');
  const [open, setOpen] = useState(false);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [idImageFrontName, setIdImageFrontName] = useState<string | null>(null);
  const [idImageBackName, setIdImageBackName] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<CustomerDuplicate[] | null>(null);
  const findDuplicates = useFindCustomerDuplicates();
  const restoreCustomer = useRestoreCustomer();

  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      address: customer?.address ?? '',
      notes: customer?.notes ?? '',
    },
  });

  const isBusy = form.formState.isSubmitting || restoreCustomer.isPending;

  function resetPickedImages() {
    setPhotoName(null);
    setIdImageFrontName(null);
    setIdImageBackName(null);
  }

  function clearDuplicates() {
    setDuplicates(null);
  }

  function closeAndReset() {
    setOpen(false);
    form.reset();
    resetPickedImages();
    clearDuplicates();
  }

  function showError(error: unknown) {
    toast.error(error instanceof ApiError ? error.message : t('genericError'));
  }

  async function findUnconfirmedDuplicates(values: CustomerInput): Promise<CustomerDuplicate[]> {
    if (customer || duplicates) {
      return [];
    }
    try {
      return await findDuplicates.mutateAsync({ name: values.name, phone: values.phone, kind });
    } catch {
      return [];
    }
  }

  async function handleSubmit(values: CustomerInput) {
    const matches = await findUnconfirmedDuplicates(values);
    if (matches.length > 0) {
      setDuplicates(matches);
      return;
    }
    try {
      await onSubmit(customer ? values : { ...values, kind });
      toast.success(customer ? t(copyKeys.updated) : t(copyKeys.created));
      closeAndReset();
    } catch (error) {
      showError(error);
    }
  }

  async function selectExistingCustomer(duplicate: CustomerDuplicate) {
    if (!onUseExisting) {
      return;
    }
    try {
      if (duplicate.status === 'DELETED') {
        await restoreCustomer.mutateAsync(duplicate.id);
        toast.success(tCustomers('restored'));
      }
      onUseExisting({ id: duplicate.id, name: duplicate.name, phone: duplicate.phone });
      closeAndReset();
    } catch (error) {
      showError(error);
    }
  }

  function submitLabel(): string {
    if (form.formState.isSubmitting) {
      return t('saving');
    }
    if (customer) {
      return t('saveChanges');
    }
    return duplicates ? t(copyKeys.saveAsNew) : t(copyKeys.create);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          form.reset({
            name: customer?.name ?? '',
            phone: customer?.phone ?? '',
            address: customer?.address ?? '',
            notes: customer?.notes ?? '',
          });
          resetPickedImages();
          clearDuplicates();
        }
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{customer ? t(copyKeys.editTitle) : t(copyKeys.newTitle)}</DialogTitle>
          <DialogDescription>{customer ? t(copyKeys.editDescription) : t(copyKeys.newDescription)}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('name')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        clearDuplicates();
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => {
                const changePhone = (phone: string) => {
                  field.onChange(phone);
                  clearDuplicates();
                };
                return (
                  <FormItem>
                    <FormLabel>{t('phone')}</FormLabel>
                    <FormControl>
                      <PhoneInput {...field} onChange={changePhone} onContactSelected={changePhone} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('address')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('notes')}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <ImageUploadSlot
              form={form}
              name="photo"
              label={t('photo')}
              uploadLabel={t('uploadImage')}
              existingUrl={customer?.photoUrl}
              pickedName={photoName}
              onPickedNameChange={setPhotoName}
            />
            <div className="grid grid-cols-2 gap-4">
              <ImageUploadSlot
                form={form}
                name="idImageFront"
                label={t('idImageFront')}
                uploadLabel={t('uploadImage')}
                existingUrl={customer?.idImageFrontUrl}
                pickedName={idImageFrontName}
                onPickedNameChange={setIdImageFrontName}
              />
              <ImageUploadSlot
                form={form}
                name="idImageBack"
                label={t('idImageBack')}
                uploadLabel={t('uploadImage')}
                existingUrl={customer?.idImageBackUrl}
                pickedName={idImageBackName}
                onPickedNameChange={setIdImageBackName}
              />
            </div>
            <p className="text-xs text-muted-foreground">{t('idImagesPurpose')}</p>
            {duplicates && (
              <CustomerDuplicatesWarning
                kind={kind}
                duplicates={duplicates}
                pendingCustomerId={restoreCustomer.isPending ? (restoreCustomer.variables ?? null) : null}
                disabled={isBusy}
                onUse={onUseExisting && selectExistingCustomer}
              />
            )}
            <DialogFooter>
              <Button type="submit" disabled={isBusy}>
                {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                {submitLabel()}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
