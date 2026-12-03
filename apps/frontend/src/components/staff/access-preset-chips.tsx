'use client';

import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { ACCESS_PRESETS, AccessPreset } from '@/lib/access';
import { cn } from '@/lib/utils';

const CHIP_CLASS_NAME = 'rounded-full border px-3 py-1 text-xs font-medium transition-colors';
const ACTIVE_CHIP_CLASS_NAME = 'border-primary bg-primary/10 text-primary';
const IDLE_CHIP_CLASS_NAME = 'border-border text-muted-foreground hover:bg-accent hover:text-foreground';
const CUSTOM_IDLE_CHIP_CLASS_NAME = 'border-dashed border-border text-muted-foreground';

export function AccessPresetChips({
  activePreset,
  isLoading,
  isError,
  onPick,
}: {
  activePreset: AccessPreset | null;
  isLoading: boolean;
  isError: boolean;
  onPick: (preset: AccessPreset) => void;
}) {
  const t = useTranslations('staff');

  if (isLoading) {
    return (
      <div className="flex flex-wrap gap-2">
        {ACCESS_PRESETS.map((preset) => (
          <Skeleton key={preset} className="h-7 w-24 rounded-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return <p className="text-sm text-muted-foreground">{t('genericError')}</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {ACCESS_PRESETS.map((preset) => {
        const isActive = preset === activePreset;
        return (
          <button
            key={preset}
            type="button"
            aria-pressed={isActive}
            onClick={() => onPick(preset)}
            className={cn(CHIP_CLASS_NAME, isActive ? ACTIVE_CHIP_CLASS_NAME : IDLE_CHIP_CLASS_NAME)}
          >
            {t(`access.presets.${preset}`)}
          </button>
        );
      })}
      <span className={cn(CHIP_CLASS_NAME, activePreset === null ? ACTIVE_CHIP_CLASS_NAME : CUSTOM_IDLE_CHIP_CLASS_NAME)}>
        {t('access.presets.custom')}
      </span>
    </div>
  );
}
