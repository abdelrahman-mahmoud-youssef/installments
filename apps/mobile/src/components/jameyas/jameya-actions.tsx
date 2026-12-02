import { useState } from 'react';
import { View } from 'react-native';
import { JameyaDetail } from '@/api/jameyas';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { ListRow } from '@/components/ui/list-row';
import { useToast } from '@/components/ui/toast-context';
import { useCancelJameya } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { JameyaEditSheet } from './jameya-edit-sheet';

type OpenSheet = 'edit' | 'cancel' | null;

interface JameyaActionsProps {
  jameya: JameyaDetail;
  isMenuOpen: boolean;
  onMenuClose: () => void;
}

export function JameyaActions({ jameya, isMenuOpen, onMenuClose }: JameyaActionsProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const cancelMutation = useCancelJameya(jameya.id);
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const isActive = jameya.status === 'ACTIVE';

  const open = (sheet: OpenSheet) => {
    onMenuClose();
    setOpenSheet(sheet);
  };

  const cancelJameya = async () => {
    try {
      await cancelMutation.mutateAsync();
      showToast(t('jameyas.detail.cancelled'));
    } catch {
      showToast(t('common.genericError'), 'error');
    } finally {
      setOpenSheet(null);
    }
  };

  return (
    <>
      <BottomSheet visible={isMenuOpen} onClose={onMenuClose} title={jameya.name} scrollable={false}>
        <View>
          <ListRow icon="create-outline" title={t('jameyas.editDialog.trigger')} onPress={() => open('edit')} />
          {isActive ? (
            <ListRow
              icon="close-circle-outline"
              title={t('jameyas.detail.cancelJameya')}
              destructive
              onPress={() => open('cancel')}
            />
          ) : null}
        </View>
      </BottomSheet>

      <JameyaEditSheet visible={openSheet === 'edit'} jameya={jameya} onClose={() => setOpenSheet(null)} />

      <ConfirmSheet
        visible={openSheet === 'cancel'}
        title={t('jameyas.detail.cancelTitle')}
        message={t('jameyas.detail.cancelConfirm', { name: jameya.name })}
        confirmTitle={t('jameyas.detail.cancelJameya')}
        destructive
        loading={cancelMutation.isPending}
        onConfirm={() => void cancelJameya()}
        onCancel={() => setOpenSheet(null)}
      />
    </>
  );
}
