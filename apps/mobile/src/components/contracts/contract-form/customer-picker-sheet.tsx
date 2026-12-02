import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomerKind, CustomerListItem } from '@/api/customers';
import { customerKindCopyKeys } from '@/components/customers/customer-kind-copy';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { TextField } from '@/components/ui/text-field';
import { useCustomers } from '@/hooks/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useI18n } from '@/i18n/i18n-context';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';
import { isolateLtr, toLatinDigits } from '@/lib/format';

interface CustomerPickerSheetProps {
  visible: boolean;
  kind: CustomerKind;
  selectedIds: readonly string[];
  onClose: () => void;
  onSelect: (customer: CustomerListItem) => void;
  onCreateNew?: () => void;
}

export function CustomerPickerSheet({
  visible,
  kind,
  selectedIds,
  onClose,
  onSelect,
  onCreateNew,
}: CustomerPickerSheetProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(toLatinDigits(search.trim()));
  const copyKeys = customerKindCopyKeys[kind];
  const query = useCustomers({ q: debouncedSearch || undefined, kind, status: 'ACTIVE' });
  const customers = useMemo(() => query.data?.pages.flatMap((page) => page.data) ?? [], [query.data]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('contractForm.chooseCustomer')}>
      <View style={{ gap: spacing.md }}>
        <TextField
          label={t('common.search')}
          placeholder={t(copyKeys.searchPlaceholder)}
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        {onCreateNew ? (
          <Button title={t(copyKeys.formNewTitle)} icon="person-add-outline" variant="secondary" onPress={onCreateNew} />
        ) : null}
        {query.isPending ? <ActivityIndicator color={colors.textMuted} style={{ paddingVertical: spacing.lg }} /> : null}
        {!query.isPending && customers.length === 0 ? (
          <AppText variant="caption" tone="muted" align="center">
            {t(debouncedSearch ? copyKeys.emptySearch : copyKeys.empty)}
          </AppText>
        ) : null}
        {customers.map((customer) => {
          const isSelected = selectedIds.includes(customer.id);
          return (
            <PressableScale
              key={customer.id}
              onPress={() => onSelect(customer)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.md,
                backgroundColor: isSelected ? colors.primaryMuted : colors.surfaceMuted,
              }}
            >
              <Avatar name={customer.name} photoUrl={customer.photoUrl} size={36} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {customer.name}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {isolateLtr(customer.phone)}
                </AppText>
              </View>
              {isSelected ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
            </PressableScale>
          );
        })}
        {query.hasNextPage ? (
          <Button
            title={t('common.loadMore')}
            variant="ghost"
            loading={query.isFetchingNextPage}
            onPress={() => void query.fetchNextPage()}
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}
