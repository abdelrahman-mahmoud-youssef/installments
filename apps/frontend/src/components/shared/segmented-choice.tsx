'use client';

import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

export type SegmentedChoiceEmphasis = 'quiet' | 'normal' | 'strong';

const SELECTED_CLASS_NAME: Record<SegmentedChoiceEmphasis, string> = {
  quiet: 'has-[[data-checked]]:bg-background has-[[data-checked]]:text-foreground has-[[data-checked]]:shadow-xs',
  normal:
    'has-[[data-checked]]:bg-background has-[[data-checked]]:text-primary has-[[data-checked]]:shadow-xs has-[[data-checked]]:ring-1 has-[[data-checked]]:ring-primary/30',
  strong: 'has-[[data-checked]]:bg-primary has-[[data-checked]]:text-primary-foreground has-[[data-checked]]:shadow-xs',
};

const OPTION_CLASS_NAME =
  'relative flex min-h-9 cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-center text-xs font-medium leading-tight text-muted-foreground transition-colors hover:text-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 sm:text-sm';

const COLUMN_CLASS_NAME: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

export interface SegmentedChoiceOption<Value extends string> {
  value: Value;
  label: string;
  emphasis?: SegmentedChoiceEmphasis;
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
      className={cn('grid gap-1 rounded-lg bg-muted p-1', COLUMN_CLASS_NAME[options.length], className)}
    >
      {options.map((option) => (
        <label key={option.value} className={cn(OPTION_CLASS_NAME, SELECTED_CLASS_NAME[option.emphasis ?? 'quiet'])}>
          <RadioGroupItem value={option.value} className="absolute inset-0 size-full rounded-md border-none opacity-0" />
          {option.label}
        </label>
      ))}
    </RadioGroup>
  );
}
