import type { RemoteRoute } from '@/shared/routing/types';

import type { Coordinates } from '../../../schema/stopSchema';
import type { DayRoute } from './route';

const nearestOnPath = (path: Coordinates[], target: Coordinates): Coordinates => {
  let best = target;
  let bestDistance = Infinity;
  for (const point of path) {
    const distance =
      (point.latitude - target.latitude) ** 2 + (point.longitude - target.longitude) ** 2;
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
};

export const withRemoteRoute = (route: DayRoute, remote: RemoteRoute): DayRoute => {
  if (remote.legs.length !== route.legs.length || remote.path.length < 2) {
    return route;
  }
  return {
    ...route,
    legs: route.legs.map((leg, index) => ({
      ...leg,
      distanceMeters: remote.legs[index].distanceMeters,
      durationSeconds: remote.legs[index].durationSeconds,
      midpoint: nearestOnPath(remote.path, leg.midpoint),
    })),
    totalMeters: remote.totalMeters,
    totalSeconds: remote.totalSeconds,
    path: remote.path,
  };
};
