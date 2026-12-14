import type { FastifyInstance, FastifyRequest } from 'fastify';

import { parseBody } from '../validation.js';
import type { RoutingProvider } from './provider.js';
import { routeBodySchema } from './schemas.js';

// The provider's own quota is small and shared by every user, so a client may not use much of it.
const LIMIT = { max: 20, timeWindow: '1 minute' };

export const registerRoutingRoutes = (
  app: FastifyInstance,
  provider: RoutingProvider,
  requireSession: (request: FastifyRequest) => Promise<void>,
): void => {
  app.post('/v1/routes', { preHandler: requireSession, config: { rateLimit: LIMIT } }, async (request) => {
    const { mode, points } = parseBody(routeBodySchema, request.body);
    return { route: await provider.route(mode, points) };
  });
};
