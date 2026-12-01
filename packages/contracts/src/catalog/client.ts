import { z } from 'zod';
import {
  ERROR_CODES,
  FACET_ATTRIBUTE_TYPES,
  MAX_PRICING_QUOTE_PRODUCT_IDS,
  PRODUCT_SORTS,
  SHIPPING_METHOD_CODES,
  SUPPORTED_CURRENCY_CODES,
} from '../primitives.js';
import type { ApiErrorResponse, ErrorCode, ErrorDetail } from '../errors.js';
import type {
  AttributeValue,
  CategoriesResponseDTO,
  CategoryDTO,
  CategoryRefDTO,
  FacetAttributeDTO,
  FacetAttributeType,
  FacetCategoryDTO,
  FacetOptionDTO,
  FacetRangeDTO,
  FacetsDTO,
  FavoriteCreatedResponseDTO,
  FavoritesListResponseDTO,
  ImageDTO,
  ImageVariantDTO,
  MoneyDTO,
  PricingQuoteRequestDTO,
  PricingQuoteRequestInput,
  PricingQuoteResponseDTO,
  ProductAttributeDTO,
  ProductCardDTO,
  ProductDetailDTO,
  ProductListResponseDTO,
  ProductSort,
  QuotedProductPriceDTO,
  QuotedShippingOptionDTO,
  ShippingMethodCode,
  SupportedCurrency,
} from './public.js';

export { MAX_PRICING_QUOTE_PRODUCT_IDS, SUPPORTED_CURRENCY_CODES };

export type {
  ApiErrorResponse,
  AttributeValue,
  CategoriesResponseDTO,
  CategoryDTO,
  CategoryRefDTO,
  ErrorCode,
  ErrorDetail,
  FacetAttributeDTO,
  FacetAttributeType,
  FacetCategoryDTO,
  FacetOptionDTO,
  FacetRangeDTO,
  FacetsDTO,
  FavoriteCreatedResponseDTO,
  FavoritesListResponseDTO,
  ImageDTO,
  ImageVariantDTO,
  MoneyDTO,
  PricingQuoteRequestDTO,
  PricingQuoteRequestInput,
  PricingQuoteResponseDTO,
  ProductAttributeDTO,
  ProductCardDTO,
  ProductDetailDTO,
  ProductListResponseDTO,
  ProductSort,
  QuotedProductPriceDTO,
  QuotedShippingOptionDTO,
  ShippingMethodCode,
  SupportedCurrency,
};

/**
 * Tolerant client-side schemas (`z.object` strips unknown keys by default in Zod 4)
 * enforcing exact DTO parity with server-side `.strict()` contracts so additive API
 * fields never break the UI.
 */

const clientSupportedCurrencySchema = z.enum(SUPPORTED_CURRENCY_CODES);
const clientFacetAttributeTypeSchema = z.enum(FACET_ATTRIBUTE_TYPES);
const clientShippingMethodCodeSchema = z.enum(SHIPPING_METHOD_CODES);
const clientErrorCodeSchema = z.enum(ERROR_CODES);
const clientAttributeValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export const clientProductSortSchema = z.toZod<ProductSort>()(z.enum(PRODUCT_SORTS));

export const clientMoneySchema = z.toZod<MoneyDTO>()(
  z.object({
    amount: z.number().int().nonnegative(),
    currency: clientSupportedCurrencySchema,
  }),
);

export const clientImageVariantSchema = z.toZod<ImageVariantDTO>()(
  z.object({
    name: z.string().min(1),
    url: z.url(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
);

export const clientImageDtoSchema = z.toZod<ImageDTO>()(
  z.object({
    id: z.uuid(),
    alt: z.string(),
    width: z.number().int().nonnegative(),
    height: z.number().int().nonnegative(),
    placeholder: z.string(),
    variants: z.array(clientImageVariantSchema),
  }),
);

export const clientProductAttributeDtoSchema = z.toZod<ProductAttributeDTO>()(
  z.object({
    code: z.string().min(1),
    label: z.string().min(1),
    value: clientAttributeValueSchema,
    unit: z.string().optional(),
    icon: z.string().optional(),
  }),
);

export const clientProductCardDtoSchema = z.toZod<ProductCardDTO>()(
  z.object({
    id: z.uuid(),
    slug: z.string().min(1),
    name: z.string().min(1),
    price: clientMoneySchema,
    inStock: z.boolean(),
    image: clientImageDtoSchema.nullable(),
    highlights: z.array(clientProductAttributeDtoSchema),
    categorySlug: z.string().min(1),
  }),
);

export const clientCategoryRefSchema = z.toZod<CategoryRefDTO>()(
  z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
  }),
);

export const clientProductDetailDtoSchema = z.toZod<ProductDetailDTO>()(
  z.object({
    id: z.uuid(),
    slug: z.string().min(1),
    name: z.string().min(1),
    description: z.string(),
    price: clientMoneySchema,
    inStock: z.boolean(),
    category: clientCategoryRefSchema,
    breadcrumbs: z.array(clientCategoryRefSchema),
    images: z.array(clientImageDtoSchema),
    attributes: z.array(clientProductAttributeDtoSchema),
  }),
);

export const clientCategoryDtoSchema: z.ZodType<CategoryDTO> = z.lazy(() =>
  z.object({
    id: z.uuid(),
    slug: z.string().min(1),
    name: z.string().min(1),
    productCount: z.number().int().nonnegative(),
    children: z.array(clientCategoryDtoSchema),
  }),
);

export const clientCategoriesResponseSchema = z.toZod<CategoriesResponseDTO>()(
  z.array(clientCategoryDtoSchema),
);

export const clientProductListResponseSchema = z.toZod<ProductListResponseDTO>()(
  z.object({
    items: z.array(clientProductCardDtoSchema),
    nextCursor: z.string().nullable(),
  }),
);

export const clientFacetCategorySchema = z.toZod<FacetCategoryDTO>()(
  z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    count: z.number().int().nonnegative(),
  }),
);

export const clientFacetOptionSchema = z.toZod<FacetOptionDTO>()(
  z.object({
    value: z.string(),
    label: z.string().optional(),
    count: z.number().int().nonnegative(),
  }),
);

export const clientFacetRangeSchema = z.toZod<FacetRangeDTO>()(
  z.object({
    min: z.number(),
    max: z.number(),
  }),
);

export const clientFacetAttributeSchema = z.toZod<FacetAttributeDTO>()(
  z.object({
    code: z.string().min(1),
    label: z.string().min(1),
    type: clientFacetAttributeTypeSchema,
    unit: z.string().optional(),
    options: z.array(clientFacetOptionSchema).optional(),
    range: clientFacetRangeSchema.optional(),
  }),
);

export const clientFacetsDtoSchema = z.toZod<FacetsDTO>()(
  z.object({
    price: z.object({
      min: z.number().int().nonnegative().nullable(),
      max: z.number().int().nonnegative().nullable(),
    }),
    categories: z.array(clientFacetCategorySchema),
    attributes: z.array(clientFacetAttributeSchema),
  }),
);

export const clientFavoriteCreatedResponseSchema = z.toZod<FavoriteCreatedResponseDTO>()(
  z.object({
    favorited: z.literal(true),
  }),
);

export const clientFavoritesListResponseSchema = z.toZod<FavoritesListResponseDTO>()(
  z.object({
    productIds: z.array(z.uuid()),
  }),
);

export const clientQuotedProductPriceSchema = z.toZod<QuotedProductPriceDTO>()(
  z.object({
    productId: z.uuid(),
    price: clientMoneySchema,
    inStock: z.boolean(),
  }),
);

export const clientQuotedShippingOptionSchema = z.toZod<QuotedShippingOptionDTO>()(
  z.object({
    id: clientShippingMethodCodeSchema,
    basePriceCents: z.number().int().nonnegative(),
  }),
);

export const clientPricingQuoteResponseSchema = z.toZod<PricingQuoteResponseDTO>()(
  z.object({
    currency: clientSupportedCurrencySchema,
    items: z.array(clientQuotedProductPriceSchema),
    freeShippingThresholdCents: z.number().int().nonnegative(),
    shippingOptions: z.array(clientQuotedShippingOptionSchema).min(1),
  }),
);

export const clientErrorDetailSchema = z.toZod<ErrorDetail>()(
  z.object({
    path: z.string(),
    message: z.string(),
  }),
);

export const clientApiErrorResponseSchema = z.toZod<ApiErrorResponse>()(
  z.object({
    error: z.object({
      code: clientErrorCodeSchema,
      message: z.string(),
      details: z.array(clientErrorDetailSchema).optional(),
      requestId: z.string(),
    }),
  }),
);
