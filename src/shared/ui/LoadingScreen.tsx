import { StyleSheet, Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/shared/theme';

import { Spinner } from './Spinner';

type LoadingScreenProps = {
  label: string;
};

export const LoadingScreen = ({ label }: LoadingScreenProps) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Spinner label={label} size="large" />
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  label: {
    ...typography.large,
    textAlign: 'center',
  },
});
