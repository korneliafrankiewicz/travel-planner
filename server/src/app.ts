import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';

import { registerAuthRoutes } from './auth/routes.js';
import { createSessionGuard } from './auth/sessionGuard.js';
import { createAuthService, type AuthService } from './auth/service.js';
import type { Config } from './config.js';
import type { Database } from './db/database.js';
import { HttpError, toErrorBody, type ErrorCode } from './errors.js';
import { createConsoleMailer, type Mailer } from './mail/mailer.js';
import { createOrsProvider, type RoutingProvider } from './routing/provider.js';
import { registerRoutingRoutes } from './routing/routes.js';
import { registerTripsRoutes } from './trips/routes.js';
import { createTripsService } from './trips/service.js';

const MAX_BODY_BYTES = 10 * 1024;
const GLOBAL_LIMIT = { max: 100, timeWindow: '1 minute' };

export type AppOptions = {
  config: Config;
  db: Database;
  mailer?: Mailer;
  routing?: RoutingProvider;
  now?: () => Date;
  logger?: boolean;
  logStream?: { write: (line: string) => void };
};

// A plain object: a Fastify instance has a `then` method, so returning one from an async function
// would unwrap it.
export type BuiltApp = { app: FastifyInstance; auth: AuthService };

const codeForStatus = (statusCode: number): ErrorCode => {
  switch (statusCode) {
    case 404:
      return 'notFound';
    case 413:
      return 'payloadTooLarge';
    case 429:
      return 'rateLimited';
    default:
      return 'validation';
  }
};

export const buildApp = async ({
  config,
  db,
  mailer,
  routing,
  now = () => new Date(),
  logger = true,
  logStream,
}: AppOptions): Promise<BuiltApp> => {
  const app = Fastify({
    // Credential headers are removed and request bodies (passwords) are never logged.
    logger: logger
      ? {
          level: config.LOG_LEVEL,
          redact: { paths: ['req.headers.authorization', 'req.headers.cookie'], remove: true },
          ...(logStream !== undefined ? { stream: logStream } : {}),
        }
      : false,
    trustProxy: config.TRUST_PROXY,
    bodyLimit: MAX_BODY_BYTES,
  });

  await app.register(helmet);
  await app.register(cors, {
    origin: config.CORS_ORIGINS.length > 0 ? config.CORS_ORIGINS : false,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  });
  await app.register(rateLimit, { global: true, ...GLOBAL_LIMIT });

  // Answers hold tokens, so nothing may be kept in a cache.
  app.addHook('onSend', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send(toErrorBody(new HttpError(404, 'notFound', 'There is nothing here')));
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send(toErrorBody(error));
    }
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode !== undefined && statusCode >= 400 && statusCode < 500) {
      const message =
        statusCode === 429
          ? 'Too many requests. Try again later.'
          : statusCode === 413
            ? 'The request is too large'
            : statusCode === 404
              ? 'There is nothing here'
              : 'The request is not valid';
      return reply
        .code(statusCode)
        .send(toErrorBody(new HttpError(statusCode, codeForStatus(statusCode), message)));
    }
    // A bug or a failure of the database. Log it, but tell the caller nothing about it.
    request.log.error({ err: error }, 'Unhandled error');
    return reply
      .code(500)
      .send(toErrorBody(new HttpError(500, 'internal', 'Something went wrong on the server')));
  });

  const auth = createAuthService({
    db,
    config,
    mailer: mailer ?? createConsoleMailer(app.log),
    log: app.log,
    now,
  });
  registerAuthRoutes(app, auth);
  const requireSession = createSessionGuard(auth);
  registerTripsRoutes(app, createTripsService({ db, now }), requireSession);
  registerRoutingRoutes(
    app,
    routing ??
      createOrsProvider({
        apiKey: config.ORS_API_KEY,
        baseUrl: config.ORS_BASE_URL.replace(/\/+$/, ''),
        timeoutMs: config.ORS_TIMEOUT_MS,
        log: app.log,
      }),
    requireSession,
  );

  app.get('/health', { config: { rateLimit: false } }, async (_request, reply) => {
    try {
      await db.query('SELECT 1');
      return { status: 'ok' };
    } catch {
      return reply.code(503).send({ status: 'unavailable' });
    }
  });

  return { app, auth };
};
