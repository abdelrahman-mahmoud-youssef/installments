import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { JAMEYA_STATUSES, JameyaStatus } from '@/api/jameyas';
import { useAuth } from '@/auth/auth-context';
import { JameyaGate } from '@/components/jameyas/jameya-gate';
import { JameyaListCard } from '@/components/jameyas/jameya-list-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FloatingActionBar } from '@/components/ui/floating-action-bar';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonCardList } from '@/components/ui/skeleton';
import { useJameyas } from '@/hooks/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useI18n } from '@/i18n/i18n-context';
import { useHeaderSearchBarOptions } from '@/navigation/use-header-search-bar-options';
import { useTheme } from '@/theme/theme-context';
import { floatingActionClearance, spacing } from '@/theme/tokens';

export default function JameyasScreen() {
  const { t } = useI18n();
  const { canView } = useAuth();
  return (
    <JameyaGate allowed={canView('jameyas')} title={t('jameyas.title')}>
      <JameyasList />
    </JameyaGate>
  );
}

function JameyasList() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const { canAct } = useAuth();
  const canCreate = canAct('jameyas');
  const [status, setStatus] = useState<JameyaStatus>('ACTIVE');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const searchBarOptions = useHeaderSearchBarOptions({
    placeholder: t('jameyas.list.searchPlaceholder'),
    onSearch: setSearch,
  });
  const query = useJameyas({ status, q: debouncedSearch || undefined });
  const { data, isPending, error, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const jameyas = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const openNewJameya = () => router.push('/jameya/new');

  return (
    <>
      <Stack.Screen
        options={{
          title: t('jameyas.title'),
          headerSearchBarOptions: searchBarOptions,
          headerRight: () => (
            <PressableScale
              onPress={() => router.push('/jameya-members')}
              accessibilityRole="button"
              accessibilityLabel={t('jameyaMembers.title')}
              hitSlop={spacing.sm}
            >
              <Ionicons name="people-outline" size={26} color={colors.primary} />
            </PressableScale>
          ),
        }}
      />
      <FlatList
        data={jameyas}
        keyExtractor={(jameya) => jameya.id}
        style={{ backgroundColor: colors.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: spacing.xxxl + (canCreate ? floatingActionClearance : 0),
          gap: spacing.md,
          flexGrow: 1,
        }}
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
          <SegmentedControl
            options={JAMEYA_STATUSES.map((value) => ({ value, label: t(`jameyas.status.${value}`) }))}
            selected={status}
            onSelect={setStatus}
          />
        }
        ListEmptyComponent={
          isPending ? (
            <SkeletonCardList count={4} />
          ) : !data ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : (
            <EmptyState
              icon="people-circle-outline"
              title={t('jameyas.list.empty')}
              message={canCreate ? t('jameyas.list.createPrompt') : undefined}
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator color={colors.textMuted} style={{ paddingVertical: spacing.lg }} />
          ) : null
        }
        renderItem={({ item }) => <JameyaListCard jameya={item} onPress={() => router.push(`/jameya/${item.id}`)} />}
      />
      {canCreate ? (
        <FloatingActionBar>
          <Button variant="glass" title={t('jameyas.newJameya')} icon="add-circle-outline" onPress={openNewJameya} />
        </FloatingActionBar>
      ) : null}
    </>
  );
}
