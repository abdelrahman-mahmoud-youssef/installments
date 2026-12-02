import { View } from 'react-native';
import { AccessProfile } from '@/api/auth';
import { AppText } from '@/components/ui/app-text';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { useI18n } from '@/i18n/i18n-context';
import { ACCESS_PRESETS, AccessPreset, AccessPresetProfiles, matchPreset } from '@/lib/staff-access';
import { spacing } from '@/theme/tokens';

type PresetChoice = AccessPreset | 'custom';

const PRESET_CHOICES: readonly PresetChoice[] = [...ACCESS_PRESETS, 'custom'];

interface AccessPresetChipsProps {
  presets: AccessPresetProfiles;
  access: AccessProfile;
  onApply: (profile: AccessProfile) => void;
}

export function AccessPresetChips({ presets, access, onApply }: AccessPresetChipsProps) {
  const { t } = useI18n();
  const selected: PresetChoice = matchPreset(access, presets) ?? 'custom';

  const choose = (choice: PresetChoice) => {
    if (choice !== 'custom') {
      onApply(presets[choice]);
    }
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="caption" tone="muted">
        {t('access.presetsLabel')}
      </AppText>
      <ChoiceChips
        options={PRESET_CHOICES.map((value) => ({ value, label: t(`access.presets.${value}`) }))}
        selected={selected}
        onSelect={choose}
      />
    </View>
  );
}
