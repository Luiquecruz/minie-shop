import { z } from 'zod';
import { clientProductCardDtoSchema } from '../catalog/client.js';
import type {
  CartCrossSellResponseDTO,
  ProductRecommendationsResponseDTO,
  RecommendationType,
} from './public.js';

export type { CartCrossSellResponseDTO, ProductRecommendationsResponseDTO, RecommendationType };

/**
 * Tolerant client-side recommendation schemas (`z.object` strips unknown keys by default in Zod 4)
 * enforcing exact DTO parity with server-side `.strict()` contracts so additive API fields
 * never break the UI.
 */

export const clientProductRecommendationsResponseSchema =
  z.toZod<ProductRecommendationsResponseDTO>()(
    z.object({
      related: z.array(clientProductCardDtoSchema).optional(),
      upsell: z.array(clientProductCardDtoSchema).optional(),
      cross_sell: z.array(clientProductCardDtoSchema).optional(),
    }),
  );

export const clientCartCrossSellResponseSchema = z.toZod<CartCrossSellResponseDTO>()(
  z.object({
    items: z.array(clientProductCardDtoSchema),
  }),
);
