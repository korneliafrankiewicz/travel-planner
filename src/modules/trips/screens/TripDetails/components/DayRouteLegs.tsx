import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing, typography, useTheme } from '@/shared/theme';

import type { DayRoute } from '../utils/route';

type DayRouteLegsProps = {
  route: DayRoute;
  legLabels: string[];
};

export const DayRouteLegs = ({ route, legLabels }: DayRouteLegsProps) => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();

  return (
    <View style={styles.legs}>
      {route.legs.map((leg, index) => (
        <View
          key={`${leg.from.stopId}-${leg.to.stopId}`}
          accessible
          accessibilityLabel={t('itinerary.route.legAccessible', {
            from: leg.from.title,
            to: leg.to.title,
            distance: legLabels[index],
          })}
          style={styles.leg}>
          <Text numberOfLines={2} style={[styles.legTitle, { color: colors.textPrimary }]}>
            {t('itinerary.route.leg', {
              fromOrder: leg.from.order,
              from: leg.from.title,
              toOrder: leg.to.order,
              to: leg.to.title,
            })}
          </Text>
          <Text style={[styles.legDistance, { color: colors.textSecondary }]}>{legLabels[index]}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  legs: {
    gap: spacing.sm,
  },
  leg: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  legTitle: {
    ...typography.small,
    flex: 1,
  },
  legDistance: {
    ...typography.smallSemibold,
  },
});
