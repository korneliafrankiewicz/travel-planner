import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { radius, spacing, typography, useTheme } from '@/shared/theme';

import type { Trip } from '../../../schema/tripSchema';
import { formatDateRange, getTripDayCount } from '../../../utils/tripDates';

type TripSummaryProps = {
  trip: Trip;
  stopCount: number;
};

export const TripSummary = ({ trip, stopCount }: TripSummaryProps) => {
  const { t, i18n } = useTranslation('trips');
  const { colors } = useTheme();
  const dayCount = getTripDayCount(trip);

  return (
    <View style={styles.summary}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {trip.title}
      </Text>
      {trip.destination !== '' && (
        <Text style={[styles.destination, { color: colors.textSecondary }]}>
          {trip.destination}
        </Text>
      )}
      <View style={styles.dateRow}>
        <Text style={[styles.dates, { color: colors.textPrimary }]}>
          {formatDateRange(trip, i18n.language)}
        </Text>
        <View style={[styles.chip, { backgroundColor: colors.accentSecondary }]}>
          <Text style={[styles.chipLabel, { color: colors.onAccentSecondary }]}>
            {t('summary.days', { count: dayCount })}
          </Text>
        </View>
      </View>
      <Text style={[styles.stops, { color: colors.textSecondary }]}>
        {t('summary.stops', { count: stopCount })}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  summary: {
    gap: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
  },
  destination: {
    ...typography.large,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  dates: {
    ...typography.largeSemibold,
  },
  chip: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  chipLabel: {
    ...typography.captionBold,
  },
  stops: {
    ...typography.small,
  },
});
