import type { FastifyBaseLogger } from 'fastify';
import { z } from 'zod';

import { HttpError } from '../errors.js';
import type { RouteMode, RoutePoint, RouteResult } from './schemas.js';

const PROFILES: Record<RouteMode, string> = {
  walking: 'foot-walking',
  driving: 'driving-car',
};
const COORDINATE_DIGITS = 5;

export type RoutingProvider = {
  route: (mode: RouteMode, points: RoutePoint[]) => Promise<RouteResult>;
};

type OrsOptions = {
  apiKey: string | undefined;
  baseUrl: string;
  timeoutMs: number;
  log?: Pick<FastifyBaseLogger, 'warn'>;
  fetch?: typeof fetch;
};

const responseSchema = z.object({
  features: z
    .array(
      z.object({
        properties: z.object({
          segments: z.array(z.object({ distance: z.number().min(0), duration: z.number().min(0) })),
        }),
        geometry: z.object({
          // GeoJSON order: longitude first, then latitude.
          coordinates: z.array(z.tuple([z.number(), z.number()]).rest(z.number())),
        }),
      }),
    )
    .min(1),
});

const roundCoordinate = (value: number): number => Number(value.toFixed(COORDINATE_DIGITS));

const unavailable = () => new HttpError(503, 'routingUnavailable', 'Routes are not available right now');

export const createOrsProvider = ({
  apiKey,
  baseUrl,
  timeoutMs,
  log,
  fetch: fetchImpl = fetch,
}: OrsOptions): RoutingProvider => ({
  route: async (mode, points) => {
    if (apiKey === undefined) {
      log?.warn('Routing is off: ORS_API_KEY is not set');
      throw unavailable();
    }

    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}/v2/directions/${PROFILES[mode]}/geojson`, {
        method: 'POST',
        headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coordinates: points.map((point) => [point.longitude, point.latitude]),
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      log?.warn({ reason: error instanceof Error ? error.name : 'unknown' }, 'Routing provider could not be reached');
      throw unavailable();
    }

    // The provider answers 404 for a place with no road or path nearby and 400 for a route that is
    // too long, so both mean "no route" for these places, not a fault.
    if (response.status === 404 || response.status === 400) {
      throw new HttpError(422, 'routeNotFound', 'No route was found between these places');
    }
    if (!response.ok) {
      log?.warn({ status: response.status, mode }, 'Routing provider answered with an error');
      throw unavailable();
    }

    const body: unknown = await response.json().catch(() => null);
    const parsed = responseSchema.safeParse(body);
    const feature = parsed.success ? parsed.data.features[0] : undefined;
    if (feature === undefined || feature.properties.segments.length !== points.length - 1) {
      log?.warn(
        {
          mode,
          topLevelKeys: typeof body === 'object' && body !== null ? Object.keys(body) : typeof body,
          invalidPaths: parsed.success ? undefined : parsed.error.issues.map((issue) => issue.path.join('.')),
          segments: feature?.properties.segments.length,
          expectedSegments: points.length - 1,
        },
        'Routing provider answered with an unexpected shape',
      );
      throw unavailable();
    }

    const legs = feature.properties.segments.map((segment) => ({
      distanceMeters: Math.round(segment.distance),
      durationSeconds: Math.round(segment.duration),
    }));
    return {
      legs,
      totalMeters: legs.reduce((total, leg) => total + leg.distanceMeters, 0),
      totalSeconds: legs.reduce((total, leg) => total + leg.durationSeconds, 0),
      path: feature.geometry.coordinates.map(([longitude, latitude]) => ({
        latitude: roundCoordinate(latitude),
        longitude: roundCoordinate(longitude),
      })),
    };
  },
});
