'use client';

import { AlertTriangle, ArrowDownLeft, CalendarClock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { BarChart, type BarDatum } from '@/components/shared/bar-chart';
import { DateText } from '@/components/shared/date-text';
import { EmptyState } from '@/components/shared/empty-state';
import { Money } from '@/components/shared/money';
import { FadeIn } from '@/components/shared/motion';
import { Section } from '@/components/shared/section';
import { Link } from '@/i18n/navigation';
import type {
  DashboardInstallmentSummary,
  DashboardPaymentSummary,
  DashboardResponse,
} from '@/lib/api/dashboard';
import { formatWeekday } from '@/lib/format';
import { routes } from '@/lib/routes';

function buildUpcoming(items: DashboardInstallmentSummary[], locale: string): BarDatum[] {
  const now = new Date();
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start + (index + 1) * 86_400_000);
    const key = day.toISOString().slice(0, 10);
    const value = items
      .filter((item) => item.dueDate.slice(0, 10) === key)
      .reduce((sum, item) => sum + (item.amount - item.paidAmount), 0);
    return { label: formatWeekday(day, locale), value };
  });
}

function InstallmentRow({
  installment,
  tone,
}: {
  installment: DashboardInstallmentSummary;
  tone?: 'danger';
}) {
  return (
    <Link
      href={routes.contract(installment.contractId)}
      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{installment.customerName}</p>
        <p className="truncate text-xs text-muted-foreground">{installment.productName}</p>
      </div>
      <div className="text-end">
        <Money
          minorUnits={installment.amount - installment.paidAmount}
          className={tone === 'danger' ? 'text-sm font-semibold text-danger' : 'text-sm font-semibold'}
        />
        <p className="text-xs text-muted-foreground">
          <DateText value={installment.dueDate} />
        </p>
      </div>
    </Link>
  );
}

function PaymentRow({ payment }: { payment: DashboardPaymentSummary }) {
  return (
    <Link
      href={routes.contract(payment.contractId)}
      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success-soft text-success">
        <ArrowDownLeft className="size-4 rtl:rotate-90" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{payment.customerName}</p>
        <p className="text-xs text-muted-foreground">
          <DateText value={payment.paidAt} />
        </p>
      </div>
      <Money minorUnits={payment.amount} className="text-sm font-semibold text-success" />
    </Link>
  );
}

export function TodaysWork({ data }: { data: DashboardResponse }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const upcoming = buildUpcoming(data.dueNext7Days, locale);

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-3">
        <FadeIn className="lg:col-span-2" delay={0.05}>
          <Section title={t('upcomingCollections')} description={t('upcomingCollectionsHint')}>
            <BarChart data={upcoming} />
          </Section>
        </FadeIn>
        <FadeIn delay={0.1}>
          <Section title={t('recentPayments')}>
            {data.recentPayments.length === 0 ? (
              <EmptyState icon={ArrowDownLeft} title={t('noPayments')} compact />
            ) : (
              <div className="space-y-0.5">
                {data.recentPayments.slice(0, 6).map((payment) => (
                  <PaymentRow key={payment.id} payment={payment} />
                ))}
              </div>
            )}
          </Section>
        </FadeIn>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <FadeIn delay={0.1}>
          <Section title={t('dueToday')}>
            {data.dueToday.length === 0 ? (
              <EmptyState icon={CalendarClock} title={t('nothingDueToday')} compact />
            ) : (
              <div className="space-y-0.5">
                {data.dueToday.slice(0, 6).map((installment) => (
                  <InstallmentRow key={installment.id} installment={installment} />
                ))}
              </div>
            )}
          </Section>
        </FadeIn>
        <FadeIn delay={0.15}>
          <Section title={t('overdue')}>
            {data.overdue.length === 0 ? (
              <EmptyState icon={AlertTriangle} title={t('noOverdue')} compact />
            ) : (
              <div className="space-y-0.5">
                {data.overdue.slice(0, 6).map((installment) => (
                  <InstallmentRow key={installment.id} installment={installment} tone="danger" />
                ))}
              </div>
            )}
          </Section>
        </FadeIn>
      </div>
    </>
  );
}
