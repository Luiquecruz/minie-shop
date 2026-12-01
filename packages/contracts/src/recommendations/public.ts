import { z } from 'zod';
import { productCardDtoSchema } from '../catalog/public.js';
import { RECOMMENDATION_TYPES } from '../primitives.js';

export const recommendationTypeSchema = z.enum(RECOMMENDATION_TYPES);
export type RecommendationType = z.infer<typeof recommendationTypeSchema>;

/**
 * Keys on GET /products/:slug/recommendations match the exact `type` values,
 * including `cross_sell` (snake_case). Every requested type key is always present
 * (as an empty array when no eligible recommendations exist).
 */
export const productRecommendationsResponseSchema = z.strictObject({
  related: z.array(productCardDtoSchema).optional(),
  upsell: z.array(productCardDtoSchema).optional(),
  cross_sell: z.array(productCardDtoSchema).optional(),
});

export type ProductRecommendationsResponseDTO = z.infer<
  typeof productRecommendationsResponseSchema
>;

export const cartCrossSellResponseSchema = z.strictObject({
  items: z.array(productCardDtoSchema),
});

export type CartCrossSellResponseDTO = z.infer<typeof cartCrossSellResponseSchema>;
