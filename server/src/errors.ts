// The first five codes match the app's `AuthError`.
export type ErrorCode =
  | 'invalidCredentials'
  | 'emailTaken'
  | 'invalidSession'
  | 'validation'
  | 'invalidResetToken'
  | 'limitReached'
  | 'rateLimited'
  | 'notFound'
  | 'payloadTooLarge'
  | 'routeNotFound'
  | 'routingUnavailable'
  | 'internal';

export type FieldProblem = { field: string; message: string };

export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details: FieldProblem[] | undefined;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: FieldProblem[]) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export type ErrorBody = {
  error: { code: ErrorCode; message: string; details?: FieldProblem[] };
};

export const toErrorBody = (error: HttpError): ErrorBody => ({
  error: {
    code: error.code,
    message: error.message,
    ...(error.details !== undefined ? { details: error.details } : {}),
  },
});
