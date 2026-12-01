import { z } from 'zod';
import { productCardDtoSchema } from '../catalog/public.js';
import { SEARCH_MODES, SEARCH_REQUESTED_MODES } from '../primitives.js';

export const searchModeSchema = z.enum(SEARCH_MODES);

export type SearchMode = z.infer<typeof searchModeSchema>;

export const searchRequestedModeSchema = z.enum(SEARCH_REQUESTED_MODES);

export type SearchRequestedMode = z.infer<typeof searchRequestedModeSchema>;

export const searchResponseSchema = z.strictObject({
  items: z.array(productCardDtoSchema),
  estimatedTotal: z.number().int().nonnegative(),
  mode: searchModeSchema,
});

export type SearchResponseDTO = z.infer<typeof searchResponseSchema>;

export const searchSuggestionSchema = z.strictObject({
  slug: z.string().min(1),
  name: z.string().min(1),
  categoryName: z.string(),
  categorySlug: z.string(),
});

export type SearchSuggestionDTO = z.infer<typeof searchSuggestionSchema>;

export const searchSuggestResponseSchema = z.strictObject({
  suggestions: z.array(searchSuggestionSchema),
  mode: searchModeSchema,
});

export type SearchSuggestResponseDTO = z.infer<typeof searchSuggestResponseSchema>;
