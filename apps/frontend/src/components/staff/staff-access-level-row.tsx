'use client';

import { useTranslations } from 'next-intl';
import { SegmentedChoice } from '@/components/shared/segmented-choice';
import { AccessLevel, AccessModule, levelsFor } from '@/lib/access';
import type { AccessRuleViolation } from '@/lib/access-rules';
import { AccessViolationMessages } from './access-violation-messages';

export function StaffAccessLevelRow({
  module,
  value,
  onChange,
  violations,
  children,
}: {
  module: AccessModule;
  value: AccessLevel;
  onChange: (level: AccessLevel) => void;
  violations: readonly AccessRuleViolation[];
  children?: React.ReactNode;
}) {
  const t = useTranslations('staff.access');
  const label = t(`modules.${module}`);
  const options = levelsFor(module).map((level) => ({ value: level, label: t(`levels.${level}`) }));

  return (
    <div className="space-y-2 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium">{label}</p>
        <SegmentedChoice value={value} options={options} onChange={onChange} label={label} className="sm:w-80" />
      </div>
      <AccessViolationMessages violations={violations} />
      {children}
    </div>
  );
}
