import { View } from 'react-native';
import { AccessLevel, AccessModule } from '@/api/auth';
import { AppText } from '@/components/ui/app-text';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useI18n } from '@/i18n/i18n-context';
import { VIEW_ONLY_MODULES } from '@/lib/staff-access';
import { spacing } from '@/theme/tokens';

const ALL_LEVELS: readonly AccessLevel[] = ['HIDDEN', 'VIEW', 'ACT'];
const VIEW_ONLY_LEVELS: readonly AccessLevel[] = ['HIDDEN', 'VIEW'];

interface AccessModuleRowProps {
  module: AccessModule;
  level: AccessLevel;
  onChange: (level: AccessLevel) => void;
}

export function AccessModuleRow({ module, level, onChange }: AccessModuleRowProps) {
  const { t } = useI18n();
  const levels = VIEW_ONLY_MODULES.includes(module) ? VIEW_ONLY_LEVELS : ALL_LEVELS;
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="caption" tone="muted">
        {t(`access.modules.${module}`)}
      </AppText>
      <SegmentedControl
        options={levels.map((value) => ({ value, label: t(`access.levels.${value}`) }))}
        selected={level}
        onSelect={onChange}
      />
    </View>
  );
}
