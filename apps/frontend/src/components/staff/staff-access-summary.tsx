'use client';

import { useTranslations } from 'next-intl';
import { StaffMember } from '@/lib/api/staff';

export function StaffAccessSummary({ member }: { member: StaffMember }) {
  const t = useTranslations('staff.access');
  return (
    <p className="text-xs font-medium text-foreground">
      {member.preset ? t(`presets.${member.preset}`) : t('customSummary')}
    </p>
  );
}
