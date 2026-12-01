import {
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  apiErrorResponseSchema,
  type ApiErrorResponse,
  type ErrorCode,
  type ErrorDetail,
} from '@minieshop/contracts';
import { ZodError, z } from 'zod';
import { AppHttpError, zodErrorToDetails } from './errors.js';

function isZodError(value: unknown): value is ZodError {
  if (value instanceof ZodError) {
    return true;
  }
  return (
    value instanceof Error &&
    value.name === 'ZodError' &&
    Array.isArray((value as { issues?: unknown }).issues)
  );
}

export function buildErrorResponse(params: {
  code: ErrorCode;
  message: string;
  requestId: string;
  details?: ErrorDetail[];
}): ApiErrorResponse {
  const candidate: ApiErrorResponse = {
    error: {
      code: params.code,
      message: params.message,
      ...(params.details && params.details.length > 0 ? { details: params.details } : {}),
      requestId: params.requestId,
    },
  };
  const parsed = apiErrorResponseSchema.safeParse(candidate);
  return parsed.success ? parsed.data : candidate;
}

function mapHttpStatusToErrorCode(statusCode: number): ErrorCode {
  switch (statusCode) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'UNAUTHENTICATED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 429:
      return 'RATE_LIMITED';
    default:
      return statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST';
  }
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyRequest>();
    const reply = ctx.getResponse<FastifyReply>();
    const requestId = typeof request.id === 'string' ? request.id : String(request.id ?? 'unknown');

    if (exception instanceof AppHttpError) {
      if (exception.headers) {
        for (const [headerName, headerValue] of Object.entries(exception.headers)) {
          void reply.header(headerName, headerValue);
        }
      }
      const isServerError = exception.statusCode >= 500;
      if (isServerError) {
        request.log.error(
          {
            err: exception,
            code: exception.code,
            internalMessage: exception.internalMessage ?? exception.message,
            requestId,
          },
          'Internal HTTP 5xx AppHttpError',
        );
      } else if (exception.statusCode === 400 && exception.code === 'VALIDATION_ERROR') {
        request.log.warn(
          {
            requestId,
            method: request.method,
            url: request.url,
            ...(exception.validation
              ? { validation: exception.validation }
              : { details: exception.details }),
            ...(process.env.NODE_ENV !== 'production' && exception.internalMessage
              ? { pretty: exception.internalMessage }
              : {}),
          },
          'Request validation failed',
        );
      }
      const payload = buildErrorResponse({
        code: exception.code,
        message:
          isServerError && exception.code === 'INTERNAL_ERROR'
            ? 'Internal server error'
            : exception.message,
        details: isServerError ? undefined : exception.details,
        requestId,
      });
      void reply.code(exception.statusCode).send(payload);
      return;
    }

    if (isZodError(exception)) {
      const flattened = exception instanceof ZodError ? z.flattenError(exception) : undefined;
      request.log.warn(
        {
          requestId,
          method: request.method,
          url: request.url,
          ...(flattened ? { validation: flattened } : {}),
          ...(process.env.NODE_ENV !== 'production' && exception instanceof ZodError
            ? { pretty: z.prettifyError(exception) }
            : {}),
        },
        'Request validation failed',
      );
      const payload = buildErrorResponse({
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: zodErrorToDetails(exception),
        requestId,
      });
      void reply.code(400).send(payload);
      return;
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : typeof response === 'object' &&
              response !== null &&
              'message' in response &&
              typeof (response as { message?: unknown }).message === 'string'
            ? (response as { message: string }).message
            : exception.message;

      if (statusCode >= 500) {
        request.log.error({ err: exception, requestId }, 'Unhandled HTTP 5xx exception');
      }

      const payload = buildErrorResponse({
        code: mapHttpStatusToErrorCode(statusCode),
        message: statusCode >= 500 ? 'Internal server error' : message,
        requestId,
      });
      void reply.code(statusCode).send(payload);
      return;
    }

    request.log.error({ err: exception, requestId }, 'Unhandled exception');

    const payload = buildErrorResponse({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      requestId,
    });
    void reply.code(500).send(payload);
  }
}
