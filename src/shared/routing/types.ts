export type RouteMode = 'walking' | 'driving';

export type RoutePointInput = { latitude: number; longitude: number };

export type RemoteRoute = {
  legs: { distanceMeters: number; durationSeconds: number }[];
  totalMeters: number;
  totalSeconds: number;
  path: RoutePointInput[];
};

export type RoutingApiErrorCode =
  | 'invalidSession'
  | 'validation'
  | 'noRoute'
  | 'unavailable'
  | 'rateLimited'
  | 'network'
  | 'unknown';

export class RoutingApiError extends Error {
  readonly code: RoutingApiErrorCode;

  constructor(code: RoutingApiErrorCode, message = code) {
    super(message);
    this.name = 'RoutingApiError';
    this.code = code;
  }
}

export const MAX_ROUTE_POINTS = 25;

export type RoutingApi = {
  fetchRoute: (
    token: string,
    mode: RouteMode,
    points: RoutePointInput[],
    signal?: AbortSignal,
  ) => Promise<RemoteRoute>;
};
