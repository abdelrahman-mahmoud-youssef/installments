'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Switch } from '@/components/ui/switch';
import type { AccessAction } from '@/lib/access';
import type { AccessRuleViolation } from '@/lib/access-rules';
import { AccessViolationMessages } from './access-violation-messages';

export function StaffAccessActionRow({
  action,
  checked,
  isAllowed,
  onChange,
  violations,
}: {
  action: AccessAction;
  checked: boolean;
  isAllowed: boolean;
  onChange: (checked: boolean) => void;
  violations: readonly AccessRuleViolation[];
}) {
  const t = useTranslations('staff.access.actions');
  const labelId = useId();

  return (
    <div className="space-y-1.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <p id={labelId} className="text-sm font-medium">
          {t(action)}
        </p>
        <Switch
          checked={checked}
          onCheckedChange={onChange}
          disabled={!checked && !isAllowed}
          aria-labelledby={labelId}
        />
      </div>
      <AccessViolationMessages violations={violations} />
    </div>
  );
}
