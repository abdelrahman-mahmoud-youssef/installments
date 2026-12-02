import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ACCESS_ACTIONS, ACCESS_MODULES } from '@/api/auth';
import { ApiError } from '@/api/client';
import { StaffMember } from '@/api/staff';
import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { useToast } from '@/components/ui/toast-context';
import { useSetStaffAccess, useSetStaffWalletAccess, useStaffAccessPresets } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { predatesPermissionsRelease } from '@/lib/app-version';
import { ACTION_RULE_VIOLATION, isAccessRuleViolation, isActionAvailable } from '@/lib/staff-access';
import { hasWalletScopeChanged } from '@/lib/staff-wallet-scope';
import { spacing } from '@/theme/tokens';
import { AccessModuleRow } from './access-module-row';
import { AccessPresetChips } from './access-preset-chips';
import { OldAppWarning } from './old-app-warning';
import { StaffWalletScopeFields } from './staff-wallet-scope-fields';
import { useStaffAccessForm } from './use-staff-access-form';

interface StaffAccessSheetProps {
  member: StaffMember | null;
  onClose: () => void;
}

export function StaffAccessSheet({ member, onClose }: StaffAccessSheetProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const presetsQuery = useStaffAccessPresets(member !== null);
  const saveAccess = useSetStaffAccess();
  const saveWalletScope = useSetStaffWalletAccess();
  const form = useStaffAccessForm();
  const { reset } = form;
  const [error, setError] = useState<string | null>(null);
  const isSaving = saveAccess.isPending || saveWalletScope.isPending;
  const showsWalletScope = form.access.modules.wallets !== 'HIDDEN';

  useEffect(() => {
    if (member) {
      reset(member);
      setError(null);
    }
  }, [member, reset]);

  const save = async () => {
    if (!member || form.violations.length > 0) {
      return;
    }
    if (showsWalletScope && form.scope === 'SELECTED' && form.selectedIds.length === 0) {
      setError(t('staff.chooseWallets'));
      return;
    }
    setError(null);
    try {
      const updated = await saveAccess.mutateAsync({ id: member.id, access: form.access });
      if (showsWalletScope && hasWalletScopeChanged(updated, form.scope, form.selectedIds)) {
        await saveWalletScope.mutateAsync({
          id: member.id,
          input: {
            walletAccess: form.scope,
            paymentMethodIds: form.scope === 'SELECTED' ? form.selectedIds : [],
          },
        });
      }
      onClose();
      showToast(t('access.saved'));
    } catch (caught) {
      const violations = caught instanceof ApiError ? caught.violations.filter(isAccessRuleViolation) : [];
      if (violations.length > 0) {
        form.showServerViolations(violations);
        return;
      }
      setError(caught instanceof ApiError ? caught.message : t('common.genericError'));
    }
  };

  return (
    <BottomSheet
      visible={member !== null}
      onClose={isSaving ? () => undefined : onClose}
      title={member ? t('access.editorTitle', { name: member.name }) : undefined}
    >
      <View style={{ gap: spacing.xl }}>
        {member && predatesPermissionsRelease(member.lastAppVersion) ? <OldAppWarning /> : null}

        {presetsQuery.data ? (
          <AccessPresetChips presets={presetsQuery.data} access={form.access} onApply={form.applyProfile} />
        ) : null}

        <View style={{ gap: spacing.lg }}>
          {ACCESS_MODULES.map((module) => (
            <AccessModuleRow
              key={module}
              module={module}
              level={form.access.modules[module]}
              onChange={(level) => form.setModule(module, level)}
            />
          ))}
        </View>

        {showsWalletScope ? (
          <StaffWalletScopeFields
            scope={form.scope}
            selectedIds={form.selectedIds}
            onScopeChange={(scope) => {
              setError(null);
              form.setScope(scope);
            }}
            onToggleWallet={(walletId) => {
              setError(null);
              form.toggleWallet(walletId);
            }}
          />
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('access.actionsSection')} />
          {ACCESS_ACTIONS.map((action) => {
            const isAvailable = isActionAvailable(form.access, action);
            const isEnabled = form.access.actions[action];
            return (
              <SwitchRow
                key={action}
                label={t(`access.actions.${action}`)}
                hint={isAvailable ? undefined : t(`access.rules.${ACTION_RULE_VIOLATION[action]}`)}
                value={isEnabled}
                disabled={!isAvailable && !isEnabled}
                onValueChange={(value) => form.setAction(action, value)}
              />
            );
          })}
        </View>

        {form.violations.length > 0 ? (
          <View style={{ gap: spacing.xs }}>
            {form.violations.map((violation) => (
              <AppText key={violation} variant="caption" tone="danger">
                {t(`access.rules.${violation}`)}
              </AppText>
            ))}
          </View>
        ) : null}
        {error ? (
          <AppText variant="caption" tone="danger">
            {error}
          </AppText>
        ) : null}
        <Button
          title={t('access.save')}
          onPress={() => void save()}
          loading={isSaving}
          disabled={form.violations.length > 0}
        />
      </View>
    </BottomSheet>
  );
}
