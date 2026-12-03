'use client';

import { Plus, Trash2, Users, UserRoundX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { CustomerFormDialog } from '@/components/customers/customer-form-dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type Column } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { EntityAvatar } from '@/components/shared/entity-avatar';
import { FadeIn } from '@/components/shared/motion';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationControls } from '@/components/shared/pagination-controls';
import { SearchInput } from '@/components/shared/search-input';
import { Section } from '@/components/shared/section';
import { TableSkeleton } from '@/components/shared/skeletons';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link, useRouter } from '@/i18n/navigation';
import { isCustomerInUseError, type CustomerListItem } from '@/lib/api/customers';
import { useAccess } from '@/hooks/use-access';
import { useCreateCustomer, useCustomers, useDeleteCustomer, usePrefetchCustomer } from '@/hooks/use-customers';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { ApiError } from '@/lib/api/client';
import { CUSTOMER_STATUSES, CustomerKind, CustomerStatus } from '@/lib/enums';
import { routes } from '@/lib/routes';

const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;

const DIRECTORY_CONFIG = {
  CONTRACT: {
    tracksOverdue: true,
    copyKeys: {
      title: 'customers.title',
      subtitle: 'customers.subtitle',
      newButton: 'customers.newCustomer',
      searchPlaceholder: 'customers.searchPlaceholder',
      loadError: 'customers.loadError',
      noResults: 'customers.noResults',
      emptyTitle: 'customers.noCustomersYet',
      emptyDescription: 'customers.createFirst',
      deleteTitle: 'customers.deleteTitle',
      deleteDescription: 'customers.deleteDescription',
      deleted: 'customers.deleted',
      deleteError: 'customers.deleteError',
      deleteInUse: 'customers.deleteInUse',
    },
  },
  JAMEYA: {
    tracksOverdue: false,
    copyKeys: {
      title: 'jameyas.members.title',
      subtitle: 'jameyas.members.subtitle',
      newButton: 'jameyas.members.newMember',
      searchPlaceholder: 'jameyas.members.searchPlaceholder',
      loadError: 'jameyas.members.loadError',
      noResults: 'jameyas.members.noResults',
      emptyTitle: 'jameyas.members.emptyTitle',
      emptyDescription: 'jameyas.members.emptyDescription',
      deleteTitle: 'jameyas.members.deleteTitle',
      deleteDescription: 'jameyas.members.deleteDescription',
      deleted: 'jameyas.members.deleted',
      deleteError: 'jameyas.members.deleteError',
      deleteInUse: 'jameyas.members.deleteInUse',
    },
  },
} as const satisfies Record<CustomerKind, { tracksOverdue: boolean; copyKeys: Record<string, string> }>;

export function CustomerDirectory({ kind, tabs }: { kind: CustomerKind; tabs?: React.ReactNode }) {
  const t = useTranslations();
  const tCustomers = useTranslations('customers');
  const tCommon = useTranslations('common');
  const tStatus = useTranslations('status');
  const { tracksOverdue, copyKeys } = DIRECTORY_CONFIG[kind];
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CustomerStatus>('ACTIVE');
  const [delayedOnly, setDelayedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);

  const prefetchCustomer = usePrefetchCustomer();
  const { data, isLoading, isError } = useCustomers({
    q: debouncedSearch || undefined,
    status,
    kind,
    delayedOnly: (tracksOverdue && delayedOnly) || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const createCustomer = useCreateCustomer();
  const deleteCustomer = useDeleteCustomer();
  const { can, canActOnCustomerKind } = useAccess();
  const canManage = canActOnCustomerKind(kind);
  const canDelete = canManage && can('deleteCustomer');

  function deleteErrorMessage(error: unknown): string {
    if (isCustomerInUseError(error)) {
      return t(copyKeys.deleteInUse);
    }
    return error instanceof ApiError ? error.message : t(copyKeys.deleteError);
  }

  const columns: Column<CustomerListItem>[] = [
    {
      id: 'name',
      header: tCustomers('name'),
      role: 'primary',
      cell: (customer) => (
        <Link href={routes.customer(customer.id)} className="group flex items-center gap-3">
          <EntityAvatar name={customer.name} photoUrl={customer.photoUrl} className="size-9 text-xs" />
          <span className="truncate font-medium group-hover:underline">{customer.name}</span>
          {tracksOverdue && customer.hasOverdue && (
            <Badge variant="destructive" className="shrink-0">
              {tCommon('delayed')}
            </Badge>
          )}
        </Link>
      ),
    },
    {
      id: 'phone',
      header: tCustomers('phone'),
      cell: (customer) => (
        <span dir="ltr" className="text-muted-foreground tabular-nums">
          {customer.phone}
        </span>
      ),
    },
    {
      id: 'address',
      header: tCustomers('address'),
      cell: (customer) => <span className="text-muted-foreground">{customer.address ?? '—'}</span>,
    },
    {
      id: 'status',
      header: tCustomers('status'),
      role: 'trailing',
      cell: (customer) => <StatusBadge status={customer.status} />,
    },
    {
      id: 'action',
      header: '',
      headerHidden: true,
      role: 'action',
      align: 'end',
      className: 'w-0',
      cell: (customer) =>
        customer.status === 'ACTIVE' && (
          <div onClick={(event) => event.stopPropagation()}>
            <ConfirmDialog
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={tCustomers('delete')}>
                  <Trash2 className="size-4 text-muted-foreground" />
                </Button>
              }
              title={t(copyKeys.deleteTitle)}
              description={t(copyKeys.deleteDescription, { name: customer.name })}
              destructive
              confirmLabel={tCustomers('delete')}
              onConfirm={async () => {
                try {
                  await deleteCustomer.mutateAsync(customer.id);
                  toast.success(t(copyKeys.deleted));
                } catch (error) {
                  toast.error(deleteErrorMessage(error));
                }
              }}
            />
          </div>
        ),
    },
  ];
  const visibleColumns = canDelete ? columns : columns.filter((column) => column.role !== 'action');

  return (
    <div className="space-y-6">
      <FadeIn>
        <PageHeader
          title={t(copyKeys.title)}
          description={t(copyKeys.subtitle)}
          actions={
            canManage && (
              <CustomerFormDialog
                kind={kind}
                trigger={
                  <Button>
                    <Plus className="size-4" />
                    {t(copyKeys.newButton)}
                  </Button>
                }
                onSubmit={(input) => createCustomer.mutateAsync(input)}
                onUseExisting={(customer) => router.push(routes.customer(customer.id))}
              />
            )
          }
        />
      </FadeIn>

      {tabs && <FadeIn delay={0.05}>{tabs}</FadeIn>}

      <FadeIn delay={0.05} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={status}
            onValueChange={(value) => {
              setStatus(value as CustomerStatus);
              setPage(1);
            }}
          >
            <div className="-mx-1 overflow-x-auto px-1">
              <TabsList className="min-w-fit">
                {CUSTOMER_STATUSES.map((value) => (
                  <TabsTrigger key={value} value={value} className="shrink-0">
                    {tStatus(value)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </Tabs>

          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder={t(copyKeys.searchPlaceholder)}
              className="max-w-sm"
            />

            {tracksOverdue && (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Switch
                  checked={delayedOnly}
                  onCheckedChange={(next) => {
                    setDelayedOnly(next);
                    setPage(1);
                  }}
                />
                {tCommon('delayedOnly')}
              </label>
            )}
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : isError || !data ? (
          <Section>
            <EmptyState icon={Users} title={t(copyKeys.loadError)} description={tCommon('tryAgain')} />
          </Section>
        ) : data.data.length === 0 ? (
          <Section>
            <EmptyState
              icon={debouncedSearch ? UserRoundX : Users}
              title={debouncedSearch ? t(copyKeys.noResults) : t(copyKeys.emptyTitle)}
              description={debouncedSearch ? undefined : t(copyKeys.emptyDescription)}
            />
          </Section>
        ) : (
          <div className="space-y-4">
            <DataTable
              columns={visibleColumns}
              rows={data.data}
              keyOf={(customer) => customer.id}
              href={(customer) => routes.customer(customer.id)}
              onRowIntent={(customer) => prefetchCustomer(customer.id)}
            />
            <PaginationControls page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
          </div>
        )}
      </FadeIn>
    </div>
  );
}
