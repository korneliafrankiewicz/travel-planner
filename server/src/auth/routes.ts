import type { FastifyInstance } from 'fastify';

import { parseBody } from '../validation.js';
import {
  deleteAccountSchema,
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetSchema,
  registerSchema,
} from './schemas.js';
import { createSessionGuard } from './sessionGuard.js';
import type { AuthService } from './service.js';

const limits = {
  register: { max: 5, timeWindow: '1 minute' },
  login: { max: 10, timeWindow: '1 minute' },
  deleteAccount: { max: 5, timeWindow: '1 minute' },
  passwordReset: { max: 5, timeWindow: '1 minute' },
  passwordResetConfirm: { max: 10, timeWindow: '1 minute' },
};

export const registerAuthRoutes = (app: FastifyInstance, service: AuthService): void => {
  app.decorateRequest('user', null);
  app.decorateRequest('sessionToken', null);

  const requireSession = createSessionGuard(service);

  app.post('/v1/auth/register', { config: { rateLimit: limits.register } }, async (request, reply) => {
    const session = await service.register(parseBody(registerSchema, request.body));
    return reply.code(201).send(session);
  });

  app.post('/v1/auth/login', { config: { rateLimit: limits.login } }, async (request) =>
    service.login(parseBody(loginSchema, request.body)),
  );

  app.post('/v1/auth/logout', { preHandler: requireSession }, async (request, reply) => {
    await service.logout(request.sessionToken!);
    return reply.code(204).send();
  });

  app.get('/v1/auth/me', { preHandler: requireSession }, async (request) => ({ user: request.user }));

  app.post(
    '/v1/auth/delete-account',
    { preHandler: requireSession, config: { rateLimit: limits.deleteAccount } },
    async (request, reply) => {
      await service.deleteAccount(request.user!.id, parseBody(deleteAccountSchema, request.body));
      return reply.code(204).send();
    },
  );

    // Always 202, whether or not the address has an account.
  app.post(
    '/v1/auth/password-reset',
    { config: { rateLimit: limits.passwordReset } },
    async (request, reply) => {
      service.requestPasswordReset(parseBody(passwordResetSchema, request.body).email);
      return reply.code(202).send({});
    },
  );

  app.post(
    '/v1/auth/password-reset/confirm',
    { config: { rateLimit: limits.passwordResetConfirm } },
    async (request, reply) => {
      const { token, password } = parseBody(passwordResetConfirmSchema, request.body);
      await service.confirmPasswordReset(token, password);
      return reply.code(204).send();
    },
  );
};
