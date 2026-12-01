import { z } from 'zod';
import { SEARCH_MODES } from '../primitives.js';
import { clientProductCardDtoSchema } from '../catalog/client.js';
import type {
  SearchMode,
  SearchRequestedMode,
  SearchResponseDTO,
  SearchSuggestResponseDTO,
  SearchSuggestionDTO,
} from './public.js';

export type {
  SearchMode,
  SearchRequestedMode,
  SearchResponseDTO,
  SearchSuggestResponseDTO,
  SearchSuggestionDTO,
};

/**
 * Tolerant client-side search schemas (`z.object` strips unknown keys by default in Zod 4)
 * enforcing exact DTO parity with server-side `.strict()` contracts so additive API fields
 * never break the UI.
 */

const clientSearchModeSchema = z.enum(SEARCH_MODES);

export const clientSearchResponseSchema = z.toZod<SearchResponseDTO>()(
  z.object({
    items: z.array(clientProductCardDtoSchema),
    estimatedTotal: z.number().int().nonnegative(),
    mode: clientSearchModeSchema,
  }),
);

export const clientSearchSuggestionSchema = z.toZod<SearchSuggestionDTO>()(
  z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    categoryName: z.string(),
    categorySlug: z.string(),
  }),
);

export const clientSearchSuggestResponseSchema = z.toZod<SearchSuggestResponseDTO>()(
  z.object({
    suggestions: z.array(clientSearchSuggestionSchema),
    mode: clientSearchModeSchema,
  }),
);
