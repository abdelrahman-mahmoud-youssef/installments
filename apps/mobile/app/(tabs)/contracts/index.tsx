import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { ContractStatus } from '@/api/contracts';
import { useAuth } from '@/auth/auth-context';
import { ContractCard } from '@/components/contracts/contract-card';
import { ContractTagFilterButton } from '@/components/contracts/contract-tag-filter-button';
import { ContractTagFilterSheet } from '@/components/contracts/contract-tag-filter-sheet';
import { AccessGate } from '@/components/ui/access-gate';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FloatingActionBar } from '@/components/ui/floating-action-bar';
import { FilterChips } from '@/components/ui/filter-chips';
import { SkeletonCardList } from '@/components/ui/skeleton';
import { useContracts, useContractTags } from '@/hooks/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useI18n } from '@/i18n/i18n-context';
import { useCollapsingLargeTitle } from '@/navigation/use-collapsing-large-title';
import { useHeaderSearchBarOptions } from '@/navigation/use-header-search-bar-options';
import { useTheme } from '@/theme/theme-context';
import { floatingActionClearance, spacing } from '@/theme/tokens';

type ContractFilter = 'all' | ContractStatus | 'delayed';

export default function ContractsScreen() {
  const { t } = useI18n();
  const { canView } = useAuth();
  return (
    <AccessGate allowed={canView('contracts')} title={t('contracts.title')}>
      <ContractsList />
    </AccessGate>
  );
}

function ContractsList() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { isAdmin, canAct } = useAuth();
  const canCreate = canAct('contracts');
  const router = useRouter();
  const [filter, setFilter] = useState<ContractFilter>('ACTIVE');
  const [tag, setTag] = useState<string | null>(null);
  const [isTagFilterOpen, setIsTagFilterOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const searchBarOptions = useHeaderSearchBarOptions({
    placeholder: t('contracts.searchPlaceholder'),
    onSearch: setSearch,
  });
  const tagsQuery = useContractTags(isAdmin);
  const tags = tagsQuery.data ?? [];

  const query = useContracts({
    q: debouncedSearch || undefined,
    status: filter === 'all' || filter === 'delayed' ? undefined : filter,
    delayedOnly: filter === 'delayed' || undefined,
    tag: tag ?? undefined,
  });
  const { data, isPending, error, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    query;

  const contracts = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const openNewContract = () => router.push('/contract/new');
  const { headerOptions, largeTitle, scrollProps } = useCollapsingLargeTitle(t('contracts.title'));

  return (
    <>
      <Stack.Screen options={{ ...headerOptions, headerSearchBarOptions: searchBarOptions }} />
      <FlatList
        {...scrollProps}
        data={contracts}
        keyExtractor={(contract) => contract.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: spacing.md,
          paddingBottom: spacing.xxxl + floatingActionClearance,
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
            <View style={{ paddingHorizontal: spacing.xl }}>{largeTitle}</View>
            <FilterChips
              options={[
                { value: 'all', label: t('contracts.filterAll') },
                { value: 'ACTIVE', label: t('contracts.filterActive') },
                { value: 'delayed', label: t('contracts.filterDelayed') },
                { value: 'COMPLETED', label: t('contracts.filterCompleted') },
                { value: 'CANCELLED', label: t('contracts.filterCancelled') },
              ]}
              selected={filter}
              onSelect={setFilter}
            />
          </View>
        }
        ListEmptyComponent={
          <View style={{ paddingHorizontal: spacing.xl }}>
            {isPending ? (
              <SkeletonCardList count={5} />
            ) : !data ? (
              <ErrorState error={error} onRetry={() => void refetch()} />
            ) : debouncedSearch ? (
              <EmptyState icon="search-outline" title={t('contracts.emptySearch')} />
            ) : (
              <EmptyState
                icon="document-text-outline"
                title={t('contracts.empty')}
                message={t('contracts.emptyHint')}
                actionTitle={canCreate ? t('contractForm.title') : undefined}
                onAction={canCreate ? openNewContract : undefined}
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
            <ContractCard contract={item} onPress={() => router.push(`/contract/${item.id}`)} />
          </View>
        )}
      />
      {canCreate || tags.length > 0 ? (
        <FloatingActionBar>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            {canCreate ? (
              <Button
                variant="glass"
                title={t('contractForm.title')}
                icon="add-circle-outline"
                onPress={openNewContract}
                style={{ flex: 1 }}
              />
            ) : null}
            {tags.length > 0 ? (
              <ContractTagFilterButton isFiltering={tag !== null} onPress={() => setIsTagFilterOpen(true)} />
            ) : null}
          </View>
        </FloatingActionBar>
      ) : null}
      <ContractTagFilterSheet
        visible={isTagFilterOpen}
        tags={tags}
        selectedTag={tag}
        onSelectTag={setTag}
        onClose={() => setIsTagFilterOpen(false)}
      />
    </>
  );
}
