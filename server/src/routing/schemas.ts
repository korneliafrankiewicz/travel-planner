import { z } from 'zod';

export const MIN_POINTS = 2;
export const MAX_POINTS = 25;

const pointSchema = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const routeBodySchema = z.strictObject({
  mode: z.enum(['walking', 'driving']),
  points: z.array(pointSchema).min(MIN_POINTS).max(MAX_POINTS),
});

export type RoutePoint = z.output<typeof pointSchema>;
export type RouteMode = z.output<typeof routeBodySchema>['mode'];

export type RouteLeg = { distanceMeters: number; durationSeconds: number };

export type RouteResult = {
  legs: RouteLeg[];
  totalMeters: number;
  totalSeconds: number;
  path: RoutePoint[];
};
