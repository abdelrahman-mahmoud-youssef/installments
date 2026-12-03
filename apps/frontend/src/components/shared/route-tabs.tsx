'use client';

import type { LucideIcon } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export interface RouteTab {
  href: string;
  label: string;
  icon: LucideIcon;
}

function findActiveHref(pathname: string, tabs: readonly RouteTab[]): string | undefined {
  return tabs
    .map((tab) => tab.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((first, second) => second.length - first.length)[0];
}

export function RouteTabs({ tabs }: { tabs: readonly RouteTab[] }) {
  const activeHref = findActiveHref(usePathname(), tabs);

  return (
    <div className="flex w-full items-center gap-1 rounded-lg bg-muted p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === activeHref ? 'page' : undefined}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors',
            tab.href === activeHref
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground/60 hover:text-foreground',
          )}
        >
          <tab.icon className="size-4" />
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
