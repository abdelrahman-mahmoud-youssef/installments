import { Stack } from 'expo-router';
import { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';
import { NoAccessState } from './no-access-state';

interface AccessGateProps {
  allowed: boolean;
  title: string;
  children: ReactNode;
}

export function AccessGate({ allowed, title, children }: AccessGateProps) {
  const { colors } = useTheme();
  if (allowed) {
    return <>{children}</>;
  }
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: spacing.xl }}
      >
        <NoAccessState />
      </ScrollView>
    </>
  );
}
