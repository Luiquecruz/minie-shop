import { z } from 'zod';
import { validationError, zodErrorToDetails } from './errors.js';

/**
 * Parses untrusted request input (body, params, query) with `.safeParse()`,
 * attaching structured `flattenError` metadata and dev-only `prettifyError` context
 * to the thrown `AppHttpError` while preserving the standardized wire contract.
 */
export function parseInput<T>(
  schema: z.ZodType<T>,
  data: unknown,
  options?: { schemaName?: string },
): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    throw validationError(zodErrorToDetails(parsed.error), 'Validation failed', {
      internalMessage:
        process.env.NODE_ENV !== 'production' ? z.prettifyError(parsed.error) : undefined,
      validation: {
        ...(options?.schemaName ? { schema: options.schemaName } : {}),
        formErrors: flattened.formErrors,
        fieldErrors: flattened.fieldErrors,
      },
    });
  }
  return parsed.data;
}
