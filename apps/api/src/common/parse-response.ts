import { z } from 'zod';
import { AppHttpError } from './errors.js';

export function parseOutput<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new AppHttpError({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      internalMessage: `Response contract validation failed:\n${z.prettifyError(parsed.error)}`,
    });
  }
  return parsed.data;
}
