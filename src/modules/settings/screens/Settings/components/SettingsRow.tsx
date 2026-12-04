import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/shared/theme';

const DISABLED_OPACITY = 0.7;

type SettingsRowProps = {
  title: string;
  hint?: string;
  trailing?: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  accessibilityRole?: 'button' | 'switch';
  checked?: boolean;
};

export const SettingsRow = ({
  title,
  hint,
  trailing,
  destructive = false,
  disabled = false,
  onPress,
  accessibilityRole = 'button',
  checked,
}: SettingsRowProps) => {
  const { colors } = useTheme();

  const content = (
    <>
      <Text style={[styles.title, { color: destructive ? colors.danger : colors.textPrimary }]}>
        {title}
      </Text>
      {trailing ?? (
        hint !== undefined && (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>{hint}</Text>
        )
      )}
    </>
  );

  if (onPress !== undefined && !disabled) {
    return (
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityLabel={title}
        accessibilityHint={hint}
        accessibilityState={accessibilityRole === 'switch' ? { checked } : undefined}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityRole={accessibilityRole}
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ disabled, checked }}
      style={[styles.row, disabled && styles.disabled]}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flexShrink: 1,
    ...typography.largeMedium,
  },
  hint: {
    ...typography.small,
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
  pressed: {
    opacity: 0.7,
  },
});
