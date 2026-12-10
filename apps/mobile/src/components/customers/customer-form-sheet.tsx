import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ApiError } from '@/api/client';
import { CreateCustomerInput, Customer, CustomerDuplicate, CustomerKind, SaveCustomerInput } from '@/api/customers';
import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { ImageSlot } from '@/components/ui/image-slot';
import { TextField } from '@/components/ui/text-field';
import { useRestoreCustomer } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { PickedImage } from '@/lib/image-picker';
import { spacing } from '@/theme/tokens';
import { CustomerDuplicatesNotice } from './customer-duplicates-notice';
import { customerKindCopyKeys } from './customer-kind-copy';
import { useCustomerDuplicateCheck } from './use-customer-duplicate-check';

export type ExistingCustomer = Pick<Customer, 'id' | 'name' | 'phone'>;

interface CustomerFormSheetProps {
  visible: boolean;
  kind: CustomerKind;
  customer: Customer | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: CreateCustomerInput) => Promise<void>;
  onUseExisting?: (customer: ExistingCustomer) => void;
}

interface PickedImages {
  photo: PickedImage | null;
  idImageFront: PickedImage | null;
  idImageBack: PickedImage | null;
}

const NO_PICKED_IMAGES: PickedImages = { photo: null, idImageFront: null, idImageBack: null };

export function CustomerFormSheet({
  visible,
  kind,
  customer,
  saving,
  onClose,
  onSubmit,
  onUseExisting,
}: CustomerFormSheetProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [images, setImages] = useState<PickedImages>(NO_PICKED_IMAGES);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; api?: string }>({});
  const duplicateCheck = useCustomerDuplicateCheck({ name: name.trim(), phone: phone.trim(), kind });
  const restoreCustomer = useRestoreCustomer();
  const restoringId = restoreCustomer.isPending ? (restoreCustomer.variables ?? null) : null;
  const isBusy = saving || duplicateCheck.isChecking || restoreCustomer.isPending;
  const isCreating = customer === null;
  const copyKeys = customerKindCopyKeys[kind];
  const hasDuplicates = duplicateCheck.matches.length > 0;

  useEffect(() => {
    if (!visible) {
      return;
    }
    setName(customer?.name ?? '');
    setPhone(customer?.phone ?? '');
    setAddress(customer?.address ?? '');
    setNotes(customer?.notes ?? '');
    setImages(NO_PICKED_IMAGES);
    setErrors({});
    duplicateCheck.reset();
  }, [visible, customer]);

  const pickImage = (key: keyof PickedImages) => (image: PickedImage) =>
    setImages((current) => ({ ...current, [key]: image }));

  const submit = async () => {
    const nextErrors = {
      name: name.trim() ? undefined : t('common.requiredField'),
      phone: phone.trim() ? undefined : t('common.requiredField'),
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.phone) {
      return;
    }
    if (isCreating && (await duplicateCheck.findUnconfirmedDuplicates()).length > 0) {
      return;
    }
    const input: SaveCustomerInput = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim(),
      photo: images.photo?.base64,
      idImageFront: images.idImageFront?.base64,
      idImageBack: images.idImageBack?.base64,
    };
    try {
      await onSubmit(isCreating ? { ...input, kind } : input);
    } catch (error) {
      setErrors({ api: error instanceof ApiError ? error.message : t('common.genericError') });
    }
  };

  const chooseExisting = async (match: CustomerDuplicate) => {
    if (!onUseExisting) {
      return;
    }
    if (match.status === 'ACTIVE') {
      onUseExisting(match);
      return;
    }
    try {
      onUseExisting(await restoreCustomer.mutateAsync(match.id));
    } catch (error) {
      setErrors({ api: error instanceof ApiError ? error.message : t('common.genericError') });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={isBusy ? () => undefined : onClose}
      title={t(isCreating ? copyKeys.formNewTitle : copyKeys.formEditTitle)}
    >
      <View style={{ gap: spacing.lg }}>
        <TextField label={t('customerForm.name')} value={name} onChangeText={setName} error={errors.name} />
        <TextField
          label={t('customerForm.phone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          error={errors.phone}
        />
        <TextField label={t('customerForm.address')} value={address} onChangeText={setAddress} optional />
        <TextField label={t('customerForm.notes')} value={notes} onChangeText={setNotes} multiline optional />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <ImageSlot
            label={t('customerForm.photo')}
            picked={images.photo}
            existingUrl={customer?.photoUrl}
            onPick={pickImage('photo')}
            square
          />
          <ImageSlot
            label={t('customerForm.idFront')}
            picked={images.idImageFront}
            existingUrl={customer?.idImageFrontUrl}
            onPick={pickImage('idImageFront')}
          />
          <ImageSlot
            label={t('customerForm.idBack')}
            picked={images.idImageBack}
            existingUrl={customer?.idImageBackUrl}
            onPick={pickImage('idImageBack')}
          />
        </View>
        <AppText variant="caption" tone="muted">
          {t('customerForm.idImagesPurpose')}
        </AppText>
        {errors.api ? (
          <AppText variant="caption" tone="danger">
            {errors.api}
          </AppText>
        ) : null}
        {hasDuplicates ? (
          <CustomerDuplicatesNotice
            matches={duplicateCheck.matches}
            restoringId={restoringId}
            disabled={isBusy}
            onChoose={onUseExisting ? (match) => void chooseExisting(match) : undefined}
          />
        ) : null}
        <Button
          title={hasDuplicates ? t('customerForm.saveAsNew') : t('common.save')}
          onPress={() => void submit()}
          loading={saving || duplicateCheck.isChecking}
          disabled={restoreCustomer.isPending}
        />
      </View>
    </BottomSheet>
  );
}
