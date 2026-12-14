import { useEffect, useState } from 'react';

import { registerAccountScope } from '@/shared/auth/accountScope';
import { loadToken } from '@/shared/auth/tokenStorage';
import { routingApi } from '@/shared/routing/routingApi';
import {
  MAX_ROUTE_POINTS,
  RoutingApiError,
  type RemoteRoute,
  type RouteMode,
  type RoutePointInput,
} from '@/shared/routing/types';

export type DayRoutingState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; route: RemoteRoute }
  | { status: 'failed'; reason: 'noRoute' | 'unavailable' };

const MAX_CACHED = 50;
const cache = new Map<string, RemoteRoute>();

export const clearDayRoutingCache = (): void => {
  cache.clear();
};

registerAccountScope(async () => {
  clearDayRoutingCache();
});

const keyOf = (mode: RouteMode, points: RoutePointInput[]): string =>
  `${mode}|${points.map((point) => `${point.latitude},${point.longitude}`).join(';')}`;

const remember = (key: string, route: RemoteRoute) => {
  if (cache.size >= MAX_CACHED) {
    cache.delete(cache.keys().next().value as string);
  }
  cache.set(key, route);
};

export const isRoutingAvailable = (): boolean => routingApi !== null;

export const useDayRouting = (
  points: RoutePointInput[],
  mode: RouteMode,
  enabled: boolean,
): DayRoutingState => {
  const key = keyOf(mode, points);
  const active = enabled && routingApi !== null && points.length <= MAX_ROUTE_POINTS;
  const [fetched, setFetched] = useState<{ key: string; state: DayRoutingState } | null>(null);

  useEffect(() => {
    const api = routingApi;
    if (!active || api === null || cache.has(key)) {
      return undefined;
    }
    const controller = new AbortController();
    const run = async () => {
      let state: DayRoutingState;
      try {
        const token = await loadToken();
        if (token === null) {
          state = { status: 'failed', reason: 'unavailable' };
        } else {
          const route = await api.fetchRoute(token, mode, points, controller.signal);
          remember(key, route);
          state = { status: 'ready', route };
        }
      } catch (error) {
        state = {
          status: 'failed',
          reason: error instanceof RoutingApiError && error.code === 'noRoute' ? 'noRoute' : 'unavailable',
        };
      }
      if (!controller.signal.aborted) {
        setFetched({ key, state });
      }
    };
    void run();
    return () => controller.abort();
    // `points` is covered by `key`, and a new array with the same places must not fetch again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, mode]);

  if (!active) {
    return { status: 'idle' };
  }
  const cached = cache.get(key);
  if (cached !== undefined) {
    return { status: 'ready', route: cached };
  }
  return fetched?.key === key ? fetched.state : { status: 'loading' };
};
