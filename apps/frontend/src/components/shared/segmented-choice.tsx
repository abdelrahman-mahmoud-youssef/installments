'use client';

import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

const OPTION_CLASS_NAME =
  'relative flex cursor-pointer items-center justify-center rounded-lg border border-border px-3 py-2 text-center text-sm font-medium text-muted-foreground transition-colors has-[[data-checked]]:border-primary has-[[data-checked]]:bg-primary/5 has-[[data-checked]]:text-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50';

const COLUMN_CLASS_NAME: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

export interface SegmentedChoiceOption<Value extends string> {
  value: Value;
  label: string;
}

export function SegmentedChoice<Value extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: Value;
  options: readonly SegmentedChoiceOption<Value>[];
  onChange: (value: Value) => void;
  label?: string;
  className?: string;
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as Value)}
      aria-label={label}
      className={cn('grid gap-2', COLUMN_CLASS_NAME[options.length], className)}
    >
      {options.map((option) => (
        <label key={option.value} className={OPTION_CLASS_NAME}>
          <RadioGroupItem value={option.value} className="absolute inset-0 size-full rounded-lg border-none opacity-0" />
          {option.label}
        </label>
      ))}
    </RadioGroup>
  );
}
