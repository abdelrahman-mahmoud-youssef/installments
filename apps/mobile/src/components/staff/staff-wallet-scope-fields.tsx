import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { WalletIcon } from '@/components/wallets/wallet-icon';
import { usePaymentMethods } from '@/hooks/queries';
import { useI18n } from '@/i18n/i18n-context';
import { maskAccountDetails } from '@/lib/format';
import { resolvePaymentMethodPreset } from '@/lib/payment-method-presets';
import { WalletScope } from '@/lib/staff-wallet-scope';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

const WALLET_ICON_SIZE = 28;

interface StaffWalletScopeFieldsProps {
  scope: WalletScope;
  selectedIds: readonly string[];
  onScopeChange: (scope: WalletScope) => void;
  onToggleWallet: (walletId: string) => void;
}

export function StaffWalletScopeFields({ scope, selectedIds, onScopeChange, onToggleWallet }: StaffWalletScopeFieldsProps) {
  const { t } = useI18n();
  const { colors, fontSize } = useTheme();
  const wallets = usePaymentMethods().data ?? [];

  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="caption" tone="muted">
        {t('access.walletScope')}
      </AppText>
      <SegmentedControl
        options={[
          { value: 'ALL', label: t('staff.walletAccessAll'), icon: 'albums-outline' },
          { value: 'SELECTED', label: t('staff.onlySelectedWallets'), icon: 'checkbox-outline' },
        ]}
        selected={scope}
        onSelect={onScopeChange}
      />
      {scope === 'SELECTED' ? (
        wallets.length === 0 ? (
          <AppText variant="caption" tone="muted">
            {t('staff.noWalletsToChoose')}
          </AppText>
        ) : (
          <View>
            {wallets.map((wallet) => {
              const isSelected = selectedIds.includes(wallet.id);
              return (
                <ListRow
                  key={wallet.id}
                  title={wallet.label}
                  subtitle={maskAccountDetails(wallet.details)}
                  onPress={() => onToggleWallet(wallet.id)}
                  trailing={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                      <WalletIcon
                        preset={resolvePaymentMethodPreset(wallet.presetKey, wallet.iconKey)}
                        size={WALLET_ICON_SIZE}
                        borderRadius={radius.full}
                      />
                      <Ionicons
                        name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={fontSize('xl')}
                        color={isSelected ? colors.primary : colors.textFaint}
                        accessibilityLabel={isSelected ? t('staff.walletSelected') : t('staff.walletNotSelected')}
                      />
                    </View>
                  }
                />
              );
            })}
          </View>
        )
      ) : null}
    </View>
  );
}
