'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Stagger, StaggerItem } from '@/components/shared/motion';
import { useAccess } from '@/hooks/use-access';
import { Link } from '@/i18n/navigation';
import { isModuleNavigationItem, isNavigationItemVisible, navigationItems } from '@/lib/navigation';

export function WorkShortcuts() {
  const t = useTranslations('dashboard');
  const tNav = useTranslations('nav');
  const access = useAccess();
  const shortcuts = navigationItems.filter(
    (item) => isModuleNavigationItem(item) && isNavigationItemVisible(item, access),
  );

  if (shortcuts.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <h2 className="font-heading text-sm font-semibold">{t('yourWork')}</h2>
      <Stagger className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.href}>
              <Link
                href={item.href}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:bg-accent/50"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-[1.15rem]" />
                </span>
                <span className="flex-1 truncate text-sm font-medium">{tNav(item.labelKey)}</span>
                <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
              </Link>
            </StaggerItem>
          );
        })}
      </Stagger>
    </section>
  );
}
