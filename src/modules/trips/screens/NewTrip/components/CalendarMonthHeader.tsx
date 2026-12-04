import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing, typography, useTheme } from '@/shared/theme';

type CalendarMonthHeaderProps = {
  monthLabel: string;
  canGoToPreviousMonth: boolean;
  onPrevious: () => void;
  onNext: () => void;
};

export const CalendarMonthHeader = ({
  monthLabel,
  canGoToPreviousMonth,
  onPrevious,
  onNext,
}: CalendarMonthHeaderProps) => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();

  return (
    <View style={styles.monthRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('form.calendar.previousMonth')}
        accessibilityState={{ disabled: !canGoToPreviousMonth }}
        disabled={!canGoToPreviousMonth}
        hitSlop={spacing.md}
        onPress={onPrevious}
        style={!canGoToPreviousMonth && styles.disabledControl}>
        <SymbolView
          tintColor={colors.textPrimary}
          name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
          size={20}
        />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.monthLabel, { color: colors.textPrimary }]}>
        {monthLabel}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('form.calendar.nextMonth')}
        hitSlop={spacing.md}
        onPress={onNext}>
        <SymbolView
          tintColor={colors.textPrimary}
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={20}
        />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  monthLabel: {
    ...typography.largeBold,
    textTransform: 'capitalize',
  },
  disabledControl: {
    opacity: 0.35,
  },
});
