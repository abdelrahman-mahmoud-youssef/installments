'use client';

import { useTranslations } from 'next-intl';
import type { AccessRuleViolation } from '@/lib/access-rules';

export function AccessViolationMessages({ violations }: { violations: readonly AccessRuleViolation[] }) {
  const t = useTranslations('staff.access.violations');

  if (violations.length === 0) {
    return null;
  }

  return (
    <div className="space-y-1">
      {violations.map((violation) => (
        <p key={violation} role="alert" className="text-xs font-medium text-destructive">
          {t(violation)}
        </p>
      ))}
    </div>
  );
}
