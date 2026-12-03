'use client';

import { FileText, Plus, SearchX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { DataTable, type Column } from '@/components/shared/data-table';
import { DateText } from '@/components/shared/date-text';
import { EmptyState } from '@/components/shared/empty-state';
import { Money } from '@/components/shared/money';
import { FadeIn } from '@/components/shared/motion';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationControls } from '@/components/shared/pagination-controls';
import { SearchInput } from '@/components/shared/search-input';
import { Section } from '@/components/shared/section';
import { TableSkeleton } from '@/components/shared/skeletons';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from '@/i18n/navigation';
import type { ContractListItem } from '@/lib/api/contracts';
import { useAccess } from '@/hooks/use-access';
import { useContracts, useContractTags, usePrefetchContract } from '@/hooks/use-contracts';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { ContractStatus, CONTRACT_STATUSES } from '@/lib/enums';
import { routes } from '@/lib/routes';

const ALL_TAGS = '__all__';

export default function ContractsPage() {
  const t = useTranslations('contracts');
  const tCommon = useTranslations('common');
  const tStatus = useTranslations('status');
  const [status, setStatus] = useState<ContractStatus>('ACTIVE');
  const [delayedOnly, setDelayedOnly] = useState(false);
  const [tag, setTag] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const { isAdmin, canAct } = useAccess();
  const { data: tags } = useContractTags({ enabled: isAdmin });
  const prefetchContract = usePrefetchContract();
  const { data, isLoading, isError } = useContracts({
    q: debouncedSearch || undefined,
    status,
    delayedOnly: delayedOnly || undefined,
    tag,
    page,
    limit: 20,
  });

  const columns: Column<ContractListItem>[] = [
    {
      id: 'product',
      header: t('product'),
      role: 'primary',
      cell: (contract) => (
        <Link href={routes.contract(contract.id)} className="flex items-center gap-2 font-medium hover:underline">
          {contract.productName}
          {contract.hasOverdue && (
            <Badge variant="destructive" className="shrink-0">
              {tCommon('delayed')}
            </Badge>
          )}
        </Link>
      ),
    },
    {
      id: 'customer',
      header: t('customer'),
      cell: (contract) => <span className="text-muted-foreground">{contract.customer.name}</span>,
    },
    {
      id: 'total',
      header: t('total'),
      cell: (contract) => <Money minorUnits={contract.totalAmount} className="font-medium" />,
    },
    {
      id: 'tag',
      header: t('tag'),
      cell: (contract) =>
        contract.tag ? (
          <Badge variant="outline" className="shrink-0">
            {contract.tag}
          </Badge>
        ) : null,
    },
    {
      id: 'status',
      header: t('status'),
      role: 'trailing',
      cell: (contract) => <StatusBadge status={contract.status} />,
    },
    {
      id: 'created',
      header: t('created'),
      cell: (contract) => (
        <span className="text-muted-foreground">
          <DateText value={contract.createdAt} />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <FadeIn>
        <PageHeader
          title={t('title')}
          description={t('subtitle')}
          actions={
            canAct('contracts') && (
              <Button render={<Link href={routes.newContract} />}>
                <Plus className="size-4" />
                {t('newContract')}
              </Button>
            )
          }
        />
      </FadeIn>

      <FadeIn delay={0.05} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={status}
            onValueChange={(value) => {
              setStatus(value as ContractStatus);
              setPage(1);
            }}
          >
            <div className="-mx-1 overflow-x-auto px-1">
              <TabsList className="min-w-fit">
                {CONTRACT_STATUSES.map((value) => (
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
              placeholder={t('searchPlaceholder')}
              className="max-w-sm"
            />
            {tags && tags.length > 0 && (
              <Select
                value={tag ?? ALL_TAGS}
                onValueChange={(value) => {
                  setTag(value && value !== ALL_TAGS ? value : undefined);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-40">
                  <SelectValue>{tag ?? t('allTags')}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_TAGS}>{t('allTags')}</SelectItem>
                  {tags.map((tagOption) => (
                    <SelectItem key={tagOption} value={tagOption}>
                      {tagOption}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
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
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : isError || !data ? (
          <Section>
            <EmptyState icon={FileText} title={t('loadError')} description={tCommon('tryAgain')} />
          </Section>
        ) : data.data.length === 0 && debouncedSearch ? (
          <Section>
            <EmptyState icon={SearchX} title={t('noResults')} />
          </Section>
        ) : data.data.length === 0 ? (
          <Section>
            <EmptyState
              icon={FileText}
              title={t('noContractsYet')}
              description={canAct('contracts') ? t('createPrompt') : undefined}
              action={
                canAct('contracts') && (
                  <Button size="sm" render={<Link href={routes.newContract} />}>
                    <Plus className="size-4" />
                    {t('newContract')}
                  </Button>
                )
              }
            />
          </Section>
        ) : (
          <div className="space-y-4">
            <DataTable
              columns={columns}
              rows={data.data}
              keyOf={(contract) => contract.id}
              href={(contract) => routes.contract(contract.id)}
              onRowIntent={(contract) => prefetchContract(contract.id)}
            />
            <PaginationControls page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
          </div>
        )}
      </FadeIn>
    </div>
  );
}
