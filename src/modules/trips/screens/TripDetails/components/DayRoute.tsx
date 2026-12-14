import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { RouteMode } from '@/shared/routing/types';
import { spacing, typography, useTheme } from '@/shared/theme';
import { SegmentedControl, type SegmentedOption } from '@/shared/ui/SegmentedControl';

import type { Stop } from '../../../schema/stopSchema';
import { isRoutingAvailable, useDayRouting } from '../hooks/useDayRouting';
import { formatDistance } from '../utils/formatDistance';
import { formatTravelTime } from '../utils/formatDuration';
import { withRemoteRoute } from '../utils/remoteRoute';
import { buildDayRoute } from '../utils/route';
import { DayRouteLegs } from './DayRouteLegs';
import { DayRouteMap } from './DayRouteMap';

type DayRouteProps = {
  stops: Stop[];
};

const MODES: RouteMode[] = ['walking', 'driving'];

// Starts closed, because every open map is a native view and a trip can have many days.
export const DayRoute = ({ stops }: DayRouteProps) => {
  const { t, i18n } = useTranslation('trips');
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<RouteMode>('walking');

  const straightRoute = buildDayRoute(stops);
  const routing = useDayRouting(
    straightRoute?.points.map((point) => point.coordinates) ?? [],
    mode,
    open && straightRoute !== null,
  );
  if (straightRoute === null) {
    return null;
  }

  const route = routing.status === 'ready' ? withRemoteRoute(straightRoute, routing.route) : straightRoute;
  const modeOptions: SegmentedOption<RouteMode>[] = MODES.map((value) => ({
    value,
    label: t(`itinerary.route.mode.${value}`),
  }));
  const real = route.totalSeconds !== undefined;
  const legLabels = route.legs.map((leg) => {
    const distance = formatDistance(t, leg.distanceMeters, i18n.language);
    return leg.durationSeconds === undefined
      ? distance
      : t('itinerary.route.legLabel', { distance, duration: formatTravelTime(t, leg.durationSeconds) });
  });
  const stopsText = t('summary.stops', { count: route.points.length });
  const totalDistance = formatDistance(t, route.totalMeters, i18n.language);
  const summary =
    route.totalSeconds === undefined
      ? t('itinerary.route.summary', { stops: stopsText, distance: totalDistance })
      : t('itinerary.route.summaryWithTime', {
          stops: stopsText,
          distance: totalDistance,
          duration: formatTravelTime(t, route.totalSeconds),
        });
  const note = real
    ? t('itinerary.route.credit')
    : routing.status === 'loading'
      ? t('itinerary.route.loading')
      : routing.status === 'failed'
        ? t(routing.reason === 'noRoute' ? 'itinerary.route.noRoute' : 'itinerary.route.unavailable')
        : t('itinerary.route.straightLine');

  return (
    <View style={[styles.container, { borderTopColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${open ? t('itinerary.route.hide') : t('itinerary.route.show')}, ${summary}`}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
        <SymbolView
          tintColor={colors.accent}
          name={{ ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route', web: 'route' }}
          size={20}
        />
        <View style={styles.toggleText}>
          <Text style={[styles.toggleLabel, { color: colors.textPrimary }]}>
            {open ? t('itinerary.route.hide') : t('itinerary.route.show')}
          </Text>
          <Text style={[styles.summary, { color: colors.textSecondary }]}>{summary}</Text>
        </View>
        <SymbolView
          tintColor={colors.textSecondary}
          name={
            open
              ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
              : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
          }
          size={16}
        />
      </Pressable>

      {open && (
        <View style={styles.details}>
          {isRoutingAvailable() && (
            <SegmentedControl
              label={t('itinerary.route.mode.label')}
              options={modeOptions}
              value={mode}
              onChange={setMode}
            />
          )}
          {Platform.OS !== 'web' && <DayRouteMap route={route} distanceLabels={legLabels} />}
          <DayRouteLegs route={route} legLabels={legLabels} />
          <Text style={[styles.note, { color: colors.textSecondary }]}>{note}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  toggleText: {
    flex: 1,
    gap: spacing.xs,
  },
  toggleLabel: {
    ...typography.largeMedium,
  },
  summary: {
    ...typography.small,
  },
  details: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  note: {
    ...typography.footnote,
  },
});
