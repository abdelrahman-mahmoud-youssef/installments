'use client';

import { useTranslations } from 'next-intl';
import { FormControl } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ACCESS_PRESETS, AccessPreset } from '@/lib/access';

export function StaffPresetSelect({ value, onChange }: { value: AccessPreset; onChange: (preset: AccessPreset) => void }) {
  const t = useTranslations('staff.access.presets');
  const items = Object.fromEntries(ACCESS_PRESETS.map((preset) => [preset, t(preset)]));

  return (
    <Select value={value} onValueChange={(next) => onChange(next as AccessPreset)} items={items}>
      <FormControl>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
      </FormControl>
      <SelectContent>
        {ACCESS_PRESETS.map((preset) => (
          <SelectItem key={preset} value={preset}>
            {t(preset)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
