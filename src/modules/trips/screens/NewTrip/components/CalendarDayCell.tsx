import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fontWeight, typography, useTheme } from '@/shared/theme';

const DAY_CELL_HEIGHT = 40;

type CalendarDayCellProps = {
  day: number;
  accessibilityLabel: string;
  isEdge: boolean;
  isBetween: boolean;
  isToday: boolean;
  isDisabled: boolean;
  onPress: () => void;
};

export const CalendarBlankCell = () => <View style={styles.dayCell} />;

export const CalendarDayCell = ({
  day,
  accessibilityLabel,
  isEdge,
  isBetween,
  isToday,
  isDisabled,
  onPress,
}: CalendarDayCellProps) => {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isEdge || isBetween, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[styles.dayCell, isBetween && { backgroundColor: colors.accentSecondary }]}>
      <View style={[styles.dayCircle, isEdge && { backgroundColor: colors.accent }]}>
        <Text
          style={[
            styles.dayLabel,
            isToday && styles.todayLabel,
            isDisabled && !isEdge && !isBetween && styles.disabledLabel,
            {
              color: isEdge
                ? colors.onAccent
                : isBetween
                  ? colors.onAccentSecondary
                  : colors.textPrimary,
            },
          ]}>
          {day}
        </Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  dayCell: {
    flex: 1,
    height: DAY_CELL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: DAY_CELL_HEIGHT - 4,
    height: DAY_CELL_HEIGHT - 4,
    borderRadius: (DAY_CELL_HEIGHT - 4) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLabel: {
    ...typography.bodyMedium,
  },
  disabledLabel: {
    opacity: 0.35,
  },
  todayLabel: {
    fontWeight: fontWeight.heavy,
    textDecorationLine: 'underline',
  },
});
