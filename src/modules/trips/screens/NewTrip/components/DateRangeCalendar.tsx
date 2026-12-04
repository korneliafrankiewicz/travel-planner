import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { radius, spacing, typography, useTheme } from '@/shared/theme';

import { parseLocalDate, toIsoDate } from '@/shared/utils/date';
import { addMonths, getMonthGrid, startOfMonth } from '../utils/calendar';
import { CalendarBlankCell, CalendarDayCell } from './CalendarDayCell';
import { CalendarMonthHeader } from './CalendarMonthHeader';

const DAYS_IN_WEEK = 7;
// 1 January 2024 was a Monday, used to get localized weekday names starting on Monday.
const MONDAY_REFERENCE = new Date(2024, 0, 1);

type DateRangeCalendarProps = {
  startDate: string | null;
  endDate: string | null;
  minDate: string;
  onSelect: (date: string) => void;
};

export const DateRangeCalendar = ({
  startDate,
  endDate,
  minDate,
  onSelect,
}: DateRangeCalendarProps) => {
  const { i18n } = useTranslation('trips');
  const { colors } = useTheme();
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(startDate !== null ? parseLocalDate(startDate) : new Date()),
  );

  const earliestMonth = startOfMonth(
    parseLocalDate(startDate !== null && startDate < minDate ? startDate : minDate),
  );
  const canGoToPreviousMonth = visibleMonth.getTime() > earliestMonth.getTime();

  const monthLabel = new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
    year: 'numeric',
  }).format(visibleMonth);
  const weekdayFormat = new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow' });
  const fullDateFormat = new Intl.DateTimeFormat(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const weekdayLabels = Array.from({ length: DAYS_IN_WEEK }, (_, index) =>
    weekdayFormat.format(new Date(2024, 0, MONDAY_REFERENCE.getDate() + index)),
  );
  const weeks = getMonthGrid(visibleMonth);
  const todayIso = toIsoDate(new Date());

  return (
    <View style={[styles.calendar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <CalendarMonthHeader
        monthLabel={monthLabel}
        canGoToPreviousMonth={canGoToPreviousMonth}
        onPrevious={() => setVisibleMonth(addMonths(visibleMonth, -1))}
        onNext={() => setVisibleMonth(addMonths(visibleMonth, 1))}
      />

      <View style={styles.weekRow}>
        {weekdayLabels.map((label, index) => (
          <Text
            key={index}
            importantForAccessibility="no"
            style={[styles.weekdayLabel, { color: colors.textSecondary }]}>
            {label}
          </Text>
        ))}
      </View>

      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.weekRow}>
          {week.map((day, dayIndex) => {
            if (day === null) {
              return <CalendarBlankCell key={dayIndex} />;
            }

            const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
            const iso = toIsoDate(date);

            return (
              <CalendarDayCell
                key={dayIndex}
                day={day}
                accessibilityLabel={fullDateFormat.format(date)}
                isEdge={iso === startDate || iso === endDate}
                isBetween={startDate !== null && endDate !== null && iso > startDate && iso < endDate}
                isToday={iso === todayIso}
                isDisabled={iso < minDate}
                onPress={() => onSelect(iso)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  calendar: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    ...typography.captionSemibold,
    paddingVertical: spacing.xs,
  },
});
