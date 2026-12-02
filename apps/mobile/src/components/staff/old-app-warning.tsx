import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { useI18n } from '@/i18n/i18n-context';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

export function OldAppWarning() {
  const { t } = useI18n();
  const { colors, fontSize } = useTheme();
  return (
    <Card style={{ backgroundColor: colors.warningMuted, borderColor: colors.warningMuted }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Ionicons name="phone-portrait-outline" size={fontSize('xl')} color={colors.warning} />
        <AppText variant="caption" tone="warning" style={{ flex: 1 }}>
          {t('access.oldAppWarning')}
        </AppText>
      </View>
    </Card>
  );
}
