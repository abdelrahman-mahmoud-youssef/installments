import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { AppText } from '@/components/ui/app-text';
import { useI18n } from '@/i18n/i18n-context';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

const CONTENT_MAX_WIDTH = 420;
const ICON_CIRCLE_SIZE = 64;
const ICON_SIZE = 30;

export function UpdateRequiredGate() {
  const { isUpgradeRequired } = useAuth();
  const { t, direction } = useI18n();
  const { colors } = useTheme();

  if (!isUpgradeRequired) {
    return null;
  }

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { direction, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
      ]}
    >
      <View style={{ width: '100%', maxWidth: CONTENT_MAX_WIDTH, padding: spacing.xl, gap: spacing.lg }}>
        <View
          style={{
            alignSelf: 'center',
            width: ICON_CIRCLE_SIZE,
            height: ICON_CIRCLE_SIZE,
            borderRadius: radius.full,
            backgroundColor: colors.primaryMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="arrow-up-circle-outline" size={ICON_SIZE} color={colors.primary} />
        </View>
        <AppText variant="title" align="center">
          {t('appUpdate.title')}
        </AppText>
        <AppText tone="muted" align="center">
          {t('appUpdate.message')}
        </AppText>
      </View>
    </View>
  );
}
