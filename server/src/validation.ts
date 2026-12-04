import type { z } from 'zod';

import { HttpError, type FieldProblem } from './errors.js';

export const parseBody = <Schema extends z.ZodType>(schema: Schema, body: unknown): z.output<Schema> => {
  const result = schema.safeParse(body);
  if (result.success) {
    return result.data;
  }
  const problems = new Map<string, FieldProblem>();
  for (const issue of result.error.issues) {
    const field = issue.path.join('.') || 'body';
    if (!problems.has(field)) {
      problems.set(field, { field, message: issue.message });
    }
  }
  const details = [...problems.values()];
  throw new HttpError(400, 'validation', 'The request is not valid', details);
};
