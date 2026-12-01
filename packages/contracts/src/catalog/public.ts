import { z } from 'zod';
import {
  FACET_ATTRIBUTE_TYPES,
  MAX_PRICING_QUOTE_PRODUCT_IDS,
  PRODUCT_SORTS,
  SHIPPING_METHOD_CODES,
  SUPPORTED_CURRENCY_CODES,
} from '../primitives.js';

export { MAX_PRICING_QUOTE_PRODUCT_IDS, SUPPORTED_CURRENCY_CODES };

export const supportedCurrencySchema = z.enum(SUPPORTED_CURRENCY_CODES);

export type SupportedCurrency = z.infer<typeof supportedCurrencySchema>;

export const moneySchema = z.strictObject({
  amount: z.number().int().nonnegative(),
  currency: supportedCurrencySchema,
});

export type MoneyDTO = z.infer<typeof moneySchema>;

export const imageVariantSchema = z.strictObject({
  name: z.string().min(1),
  url: z.url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export type ImageVariantDTO = z.infer<typeof imageVariantSchema>;

export const imageDtoSchema = z.strictObject({
  id: z.uuid(),
  alt: z.string(),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  placeholder: z.string(),
  variants: z.array(imageVariantSchema),
});

export type ImageDTO = z.infer<typeof imageDtoSchema>;

export const attributeValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export type AttributeValue = z.infer<typeof attributeValueSchema>;

export const productAttributeDtoSchema = z.strictObject({
  code: z.string().min(1),
  label: z.string().min(1),
  value: attributeValueSchema,
  unit: z.string().optional(),
  icon: z.string().optional(),
});

export type ProductAttributeDTO = z.infer<typeof productAttributeDtoSchema>;

export const productCardDtoSchema = z.strictObject({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  price: moneySchema,
  inStock: z.boolean(),
  image: imageDtoSchema.nullable(),
  highlights: z.array(productAttributeDtoSchema),
  categorySlug: z.string().min(1),
});

export type ProductCardDTO = z.infer<typeof productCardDtoSchema>;

export const categoryRefSchema = z.strictObject({
  slug: z.string().min(1),
  name: z.string().min(1),
});

export type CategoryRefDTO = z.infer<typeof categoryRefSchema>;

export const productDetailDtoSchema = z.strictObject({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  price: moneySchema,
  inStock: z.boolean(),
  category: categoryRefSchema,
  breadcrumbs: z.array(categoryRefSchema),
  images: z.array(imageDtoSchema),
  attributes: z.array(productAttributeDtoSchema),
});

export type ProductDetailDTO = z.infer<typeof productDetailDtoSchema>;

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  productCount: number;
  children: CategoryDTO[];
}

export const categoryDtoSchema: z.ZodType<CategoryDTO> = z.lazy(() =>
  z.strictObject({
    id: z.uuid(),
    slug: z.string().min(1),
    name: z.string().min(1),
    productCount: z.number().int().nonnegative(),
    children: z.array(categoryDtoSchema),
  }),
);

export const categoriesResponseSchema = z.array(categoryDtoSchema);

export type CategoriesResponseDTO = z.infer<typeof categoriesResponseSchema>;

export const productListResponseSchema = z.strictObject({
  items: z.array(productCardDtoSchema),
  nextCursor: z.string().nullable(),
});

export type ProductListResponseDTO = z.infer<typeof productListResponseSchema>;

export const facetCategorySchema = z.strictObject({
  slug: z.string().min(1),
  name: z.string().min(1),
  count: z.number().int().nonnegative(),
});

export type FacetCategoryDTO = z.infer<typeof facetCategorySchema>;

export const facetOptionSchema = z.strictObject({
  value: z.string(),
  label: z.string().optional(),
  count: z.number().int().nonnegative(),
});

export type FacetOptionDTO = z.infer<typeof facetOptionSchema>;

export const facetRangeSchema = z.strictObject({
  min: z.number(),
  max: z.number(),
});

export type FacetRangeDTO = z.infer<typeof facetRangeSchema>;

export const facetAttributeTypeSchema = z.enum(FACET_ATTRIBUTE_TYPES);

export type FacetAttributeType = z.infer<typeof facetAttributeTypeSchema>;

export const facetAttributeSchema = z.strictObject({
  code: z.string().min(1),
  label: z.string().min(1),
  type: facetAttributeTypeSchema,
  unit: z.string().optional(),
  options: z.array(facetOptionSchema).optional(),
  range: facetRangeSchema.optional(),
});

export type FacetAttributeDTO = z.infer<typeof facetAttributeSchema>;

export const facetsDtoSchema = z.strictObject({
  price: z.strictObject({
    min: z.number().int().nonnegative().nullable(),
    max: z.number().int().nonnegative().nullable(),
  }),
  categories: z.array(facetCategorySchema),
  attributes: z.array(facetAttributeSchema),
});

export type FacetsDTO = z.infer<typeof facetsDtoSchema>;

export const favoriteCreatedResponseSchema = z.strictObject({
  favorited: z.literal(true),
});

export type FavoriteCreatedResponseDTO = z.infer<typeof favoriteCreatedResponseSchema>;

export const favoritesListResponseSchema = z.strictObject({
  productIds: z.array(z.uuid()),
});

export type FavoritesListResponseDTO = z.infer<typeof favoritesListResponseSchema>;

export const productSortSchema = z.enum(PRODUCT_SORTS);

export type ProductSort = z.infer<typeof productSortSchema>;

export const productSlugParamSchema = z.strictObject({
  slug: z
    .string()
    .min(1, { error: 'Product slug is required' })
    .refine((value) => value !== 'facets', {
      error: 'Slug "facets" is reserved',
    }),
});

export type ProductSlugParam = z.infer<typeof productSlugParamSchema>;

export const productIdParamSchema = z.strictObject({
  productId: z.uuid({ error: 'productId must be a valid UUID' }),
});

export type ProductIdParam = z.infer<typeof productIdParamSchema>;

export const shippingMethodCodeSchema = z.enum(SHIPPING_METHOD_CODES);

export type ShippingMethodCode = z.infer<typeof shippingMethodCodeSchema>;

export const pricingQuoteRequestSchema = z.strictObject({
  currency: supportedCurrencySchema.default('BRL'),
  productIds: z
    .array(
      z.uuid({ error: 'Each productId must be a valid UUID' }).transform((id) => id.toLowerCase()),
    )
    .max(MAX_PRICING_QUOTE_PRODUCT_IDS),
});

export type PricingQuoteRequestDTO = z.infer<typeof pricingQuoteRequestSchema>;
export type PricingQuoteRequestInput = z.input<typeof pricingQuoteRequestSchema>;

export const quotedProductPriceSchema = z.strictObject({
  productId: z.uuid(),
  price: moneySchema,
  inStock: z.boolean(),
});

export type QuotedProductPriceDTO = z.infer<typeof quotedProductPriceSchema>;

export const quotedShippingOptionSchema = z.strictObject({
  id: shippingMethodCodeSchema,
  basePriceCents: z.number().int().nonnegative(),
});

export type QuotedShippingOptionDTO = z.infer<typeof quotedShippingOptionSchema>;

export const pricingQuoteResponseSchema = z.strictObject({
  currency: supportedCurrencySchema,
  items: z.array(quotedProductPriceSchema),
  freeShippingThresholdCents: z.number().int().nonnegative(),
  shippingOptions: z.array(quotedShippingOptionSchema).min(1),
});

export type PricingQuoteResponseDTO = z.infer<typeof pricingQuoteResponseSchema>;
