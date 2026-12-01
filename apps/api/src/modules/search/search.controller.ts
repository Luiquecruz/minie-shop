import { Controller, Get, Inject, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  searchRequestedModeSchema,
  searchResponseSchema,
  searchSuggestResponseSchema,
  supportedCurrencySchema,
} from '@minieshop/contracts';
import { z } from 'zod';
import { sendWithPublicCache } from '../../common/http-cache.js';
import { parseInput } from '../../common/parse-input.js';
import { parseOutput } from '../../common/parse-response.js';
import { SearchService } from './search.service.js';

const nonNegIntString = z
  .string()
  .regex(/^\d+$/, { error: 'Must be a non-negative integer' })
  .transform((v) => Number(v));

const currencyQuerySchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
  supportedCurrencySchema,
);

const searchQuerySchema = z
  .strictObject({
    q: z.string().trim().min(1, { error: 'Query parameter "q" is required' }),
    limit: nonNegIntString
      .refine((v) => v >= 1 && v <= 60, { error: 'limit must be between 1 and 60' })
      .optional(),
    offset: nonNegIntString
      .refine((v) => v >= 0 && v <= 200, { error: 'offset must be between 0 and 200' })
      .optional(),
    category: z.string().trim().min(1).optional(),
    minPrice: nonNegIntString.optional(),
    maxPrice: nonNegIntString.optional(),
    inStock: z.stringbool().optional(),
    mode: searchRequestedModeSchema.optional(),
    currency: currencyQuerySchema.default('BRL'),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['minPrice'],
        message: 'minPrice must be less than or equal to maxPrice',
      });
    }
  });

const suggestQuerySchema = z.strictObject({
  q: z.string().trim().min(1, { error: 'Query parameter "q" is required' }),
  limit: nonNegIntString
    .refine((v) => v >= 1 && v <= 8, { error: 'limit must be between 1 and 8' })
    .optional(),
});

@Controller('search')
export class SearchController {
  constructor(
    @Inject(SearchService)
    private readonly searchService: SearchService,
  ) {}

  @Get()
  async search(@Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const parsed = parseInput(searchQuerySchema, request.query ?? {}, {
      schemaName: 'searchQuerySchema',
    });
    const requestId = typeof request.id === 'string' ? request.id : String(request.id ?? 'unknown');

    const abortController = new AbortController();
    const onClientDisconnect = (): void => {
      if (!reply.raw.writableEnded) {
        abortController.abort();
      }
    };
    reply.raw.once('close', onClientDisconnect);

    try {
      const result = await this.searchService.search(
        {
          q: parsed.q,
          limit: parsed.limit ?? 12,
          offset: parsed.offset ?? 0,
          category: parsed.category,
          minPrice: parsed.minPrice,
          maxPrice: parsed.maxPrice,
          inStock: parsed.inStock,
          mode: parsed.mode ?? 'hybrid',
          currency: parsed.currency,
        },
        { requestId, logger: request.log, signal: abortController.signal },
      );

      if (abortController.signal.aborted || reply.raw.writableEnded) {
        return;
      }

      const payload = parseOutput(searchResponseSchema, result);
      await sendWithPublicCache(request, reply, payload);
    } finally {
      reply.raw.off('close', onClientDisconnect);
    }
  }

  @Get('suggest')
  async suggest(@Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const parsed = parseInput(suggestQuerySchema, request.query ?? {}, {
      schemaName: 'suggestQuerySchema',
    });
    const requestId = typeof request.id === 'string' ? request.id : String(request.id ?? 'unknown');

    const result = await this.searchService.suggest(parsed.q, parsed.limit ?? 8, {
      requestId,
      logger: request.log,
    });

    const payload = parseOutput(searchSuggestResponseSchema, result);
    await sendWithPublicCache(request, reply, payload);
  }
}
