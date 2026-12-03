import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';

import { parseBody } from '../auth/routes.js';
import {
  deleteQuerySchema,
  idSchema,
  stopBodySchema,
  syncQuerySchema,
  tripBodySchema,
} from './schemas.js';
import type { TripsService } from './service.js';

// Limits per client address and per minute.
const limits = {
  write: { max: 120, timeWindow: '1 minute' },
  sync: { max: 30, timeWindow: '1 minute' },
};

const paramsSchema = z.strictObject({ id: idSchema });

export const registerTripsRoutes = (
  app: FastifyInstance,
  service: TripsService,
  requireSession: (request: FastifyRequest) => Promise<void>,
): void => {
  const idOf = (request: FastifyRequest): string => parseBody(paramsSchema, request.params).id;
  const userOf = (request: FastifyRequest): string => request.user!.id;
  const write = { preHandler: requireSession, config: { rateLimit: limits.write } };

  app.put('/v1/trips/:id', write, async (request) => ({
    trip: await service.putTrip(userOf(request), idOf(request), parseBody(tripBodySchema, request.body)),
  }));

  app.delete('/v1/trips/:id', write, async (request) => ({
    trip: await service.removeTrip(
      userOf(request),
      idOf(request),
      parseBody(deleteQuerySchema, request.query).updatedAt,
    ),
  }));

  app.put('/v1/stops/:id', write, async (request) => ({
    stop: await service.putStop(userOf(request), idOf(request), parseBody(stopBodySchema, request.body)),
  }));

  app.delete('/v1/stops/:id', write, async (request) => ({
    stop: await service.removeStop(
      userOf(request),
      idOf(request),
      parseBody(deleteQuerySchema, request.query).updatedAt,
    ),
  }));

  app.get('/v1/sync', { preHandler: requireSession, config: { rateLimit: limits.sync } }, async (request) =>
    service.changesSince(userOf(request), parseBody(syncQuerySchema, request.query).since),
  );
};
