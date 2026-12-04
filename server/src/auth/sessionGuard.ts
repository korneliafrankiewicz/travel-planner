import type { FastifyRequest } from 'fastify';

import { HttpError } from '../errors.js';
import type { PublicUser } from './schemas.js';
import type { AuthService } from './service.js';

declare module 'fastify' {
  interface FastifyRequest {
    user: PublicUser | null;
    sessionToken: string | null;
  }
}

const BEARER = /^Bearer ([A-Za-z0-9_-]{1,200})$/i;

export const createSessionGuard =
  (service: AuthService) =>
  async (request: FastifyRequest): Promise<void> => {
    const match = BEARER.exec(request.headers.authorization ?? '');
    if (match === null) {
      throw new HttpError(401, 'invalidSession', 'The session is not valid');
    }
    const token = match[1]!;
    request.user = await service.getSessionUser(token);
    request.sessionToken = token;
  };
