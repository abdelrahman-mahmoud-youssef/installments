import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { CustomerDuplicate } from '@/api/customers';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useI18n } from '@/i18n/i18n-context';
import { isolateLtr } from '@/lib/format';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

interface CustomerDuplicatesNoticeProps {
  matches: CustomerDuplicate[];
  restoringId: string | null;
  disabled: boolean;
  onChoose?: (match: CustomerDuplicate) => void;
}

export function CustomerDuplicatesNotice({ matches, restoringId, disabled, onChoose }: CustomerDuplicatesNoticeProps) {
  const { t } = useI18n();
  const { colors } = useTheme();

  return (
    <Card style={{ backgroundColor: colors.warningMuted, borderColor: colors.warningMuted }}>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Ionicons name="people-outline" size={22} color={colors.warning} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="bodyStrong" tone="warning">
              {t('customerForm.duplicateTitle')}
            </AppText>
            <AppText variant="caption" tone="muted">
              {t('customerForm.duplicateMessage')}
            </AppText>
          </View>
        </View>
        {matches.map((match) => (
          <View key={match.id} style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyStrong">{match.name}</AppText>
                <AppText variant="caption" tone="muted">
                  {isolateLtr(match.phone)}
                </AppText>
              </View>
              {match.status === 'DELETED' ? <Badge label={t('customerForm.duplicateDeleted')} tone="neutral" /> : null}
            </View>
            {onChoose ? (
              <Button
                variant="secondary"
                title={match.status === 'DELETED' ? t('customerForm.restoreAndUse') : t('customerForm.useExisting')}
                onPress={() => onChoose(match)}
                loading={restoringId === match.id}
                disabled={disabled}
              />
            ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}
