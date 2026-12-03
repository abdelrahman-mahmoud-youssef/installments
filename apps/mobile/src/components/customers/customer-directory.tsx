import { Stack, useRouter } from 'expo-router';
import { ReactNode, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { CustomerKind, CustomerListItem } from '@/api/customers';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/button';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { FloatingActionBar } from '@/components/ui/floating-action-bar';
import { SkeletonCardList } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast-context';
import { useCreateCustomer, useCustomers, useDeleteCustomer } from '@/hooks/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useI18n } from '@/i18n/i18n-context';
import { CUSTOMER_KIND_MODULE } from '@/lib/staff-access';
import { useCollapsingLargeTitle } from '@/navigation/use-collapsing-large-title';
import { useHeaderSearchBarOptions } from '@/navigation/use-header-search-bar-options';
import { useTheme } from '@/theme/theme-context';
import { floatingActionClearance, spacing } from '@/theme/tokens';
import { CustomerCard } from './customer-card';
import { customerDeleteErrorKey } from './customer-delete-error';
import { CustomerFormSheet, ExistingCustomer } from './customer-form-sheet';
import { customerKindCopyKeys } from './customer-kind-copy';

type CustomerFilter = 'active' | 'delayed' | 'deleted';

const FILTERS_BY_KIND: Record<CustomerKind, readonly CustomerFilter[]> = {
  CONTRACT: ['active', 'delayed', 'deleted'],
  JAMEYA: ['active', 'deleted'],
};

const FILTER_LABEL_KEYS: Record<CustomerFilter, string> = {
  active: 'common.active',
  delayed: 'customers.delayedOnly',
  deleted: 'customerActions.deletedFilter',
};

export function CustomerDirectory({ kind, tabs }: { kind: CustomerKind; tabs?: ReactNode }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const { canAct, can } = useAuth();
  const canManage = canAct(CUSTOMER_KIND_MODULE[kind]);
  const canDelete = canManage && can('deleteCustomer');
  const copyKeys = customerKindCopyKeys[kind];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('active');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CustomerListItem | null>(null);
  const debouncedSearch = useDebouncedValue(search);
  const searchBarOptions = useHeaderSearchBarOptions({
    placeholder: t(copyKeys.searchPlaceholder),
    onSearch: setSearch,
  });
  const { showToast } = useToast();
  const createCustomer = useCreateCustomer();
  const deleteCustomer = useDeleteCustomer();

  const query = useCustomers({
    q: debouncedSearch.trim() || undefined,
    kind,
    status: filter === 'deleted' ? 'DELETED' : 'ACTIVE',
    delayedOnly: filter === 'delayed' || undefined,
  });

  const confirmDelete = async () => {
    if (!pendingDelete) {
      return;
    }
    try {
      await deleteCustomer.mutateAsync(pendingDelete.id);
      showToast(t('customerActions.deletedToast'));
    } catch (error) {
      showToast(t(customerDeleteErrorKey(error)), 'error');
    } finally {
      setPendingDelete(null);
    }
  };
  const openCustomer = (customer: ExistingCustomer) => {
    setIsFormOpen(false);
    router.push(`/customer/${customer.id}`);
  };

  const { data, isPending, error, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    query;

  const customers = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const { headerOptions, largeTitle, scrollProps } = useCollapsingLargeTitle(t(copyKeys.title));

  return (
    <>
      <Stack.Screen options={{ ...headerOptions, headerSearchBarOptions: searchBarOptions }} />
      <FlatList
        {...scrollProps}
        data={customers}
        keyExtractor={(customer) => customer.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: spacing.md,
          paddingBottom: spacing.xxxl + (canManage ? floatingActionClearance : 0),
          gap: spacing.md,
          flexGrow: 1,
        }}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.textMuted} />
        }
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <View style={{ paddingHorizontal: spacing.xl, gap: spacing.md }}>
              {largeTitle}
              {tabs}
            </View>
            <FilterChips
              options={FILTERS_BY_KIND[kind].map((value) => ({ value, label: t(FILTER_LABEL_KEYS[value]) }))}
              selected={filter}
              onSelect={setFilter}
            />
          </View>
        }
        ListEmptyComponent={
          <View style={{ paddingHorizontal: spacing.xl }}>
            {isPending ? (
              <SkeletonCardList count={5} rows={1} />
            ) : !data ? (
              <ErrorState error={error} onRetry={() => void refetch()} />
            ) : debouncedSearch.trim() ? (
              <EmptyState icon="search-outline" title={t(copyKeys.emptySearch)} />
            ) : (
              <EmptyState
                icon="people-outline"
                title={t(copyKeys.empty)}
                message={t(copyKeys.emptyHint)}
                actionTitle={canManage ? t(copyKeys.newAction) : undefined}
                onAction={canManage ? () => setIsFormOpen(true) : undefined}
              />
            )}
          </View>
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator color={colors.textMuted} style={{ paddingVertical: spacing.lg }} />
          ) : null
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: spacing.xl }}>
            <CustomerCard
              customer={item}
              onPress={() => router.push(`/customer/${item.id}`)}
              onLongPress={canDelete && item.status === 'ACTIVE' ? () => setPendingDelete(item) : undefined}
            />
          </View>
        )}
      />
      {canManage ? (
        <FloatingActionBar>
          <Button
            variant="glass"
            title={t(copyKeys.newAction)}
            icon="person-add-outline"
            onPress={() => setIsFormOpen(true)}
          />
        </FloatingActionBar>
      ) : null}
      <CustomerFormSheet
        visible={isFormOpen}
        kind={kind}
        customer={null}
        saving={createCustomer.isPending}
        onClose={() => setIsFormOpen(false)}
        onSubmit={async (input) => {
          const customer = await createCustomer.mutateAsync(input);
          showToast(t('customerForm.created'));
          openCustomer(customer);
        }}
        onUseExisting={openCustomer}
      />
      <ConfirmSheet
        visible={pendingDelete !== null}
        title={t('customerActions.deleteTitle')}
        message={pendingDelete ? t('customerActions.deleteConfirm', { name: pendingDelete.name }) : ''}
        confirmTitle={t('customerActions.delete')}
        destructive
        loading={deleteCustomer.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
