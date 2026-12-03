/**
 * Zod-free domain primitive tuples and constants shared across server (`.strict()`)
 * and tolerant client schemas without pulling server schemas or Zod into pure type/constant consumers.
 */

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'INTERNAL_ERROR',
  'RATE_LIMITED',
  'CHAOS_FAILURE',
  'BAD_REQUEST',
  'CONFLICT',
  'INVALID_CREDENTIALS',
  'EMAIL_NOT_VERIFIED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'CSRF_INVALID',
  'PAYMENT_DECLINED',
] as const;

export const SUPPORTED_CURRENCY_CODES = ['BRL', 'USD', 'EUR'] as const;

export const FACET_ATTRIBUTE_TYPES = ['string', 'number', 'boolean', 'enum'] as const;

export const PRODUCT_SORTS = [
  'newest',
  'price_asc',
  'price_desc',
  'name_asc',
  'relevance',
] as const;

export const SHIPPING_METHOD_CODES = ['standard', 'express', 'pickup'] as const;

export const MAX_PRICING_QUOTE_PRODUCT_IDS = 100;

export const SEARCH_MODES = ['hybrid', 'keyword', 'postgres'] as const;

export const SEARCH_REQUESTED_MODES = ['hybrid', 'keyword'] as const;

export const RECOMMENDATION_TYPES = ['related', 'upsell', 'cross_sell'] as const;

export const BRAZIL_UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

export const STAFF_ROLE_CODES = ['admin', 'catalog_manager', 'support'] as const;

export const AUDIT_ACTOR_TYPES = ['system', 'customer', 'staff'] as const;

export const PAYMENT_METHODS = ['pix', 'credit_card'] as const;

export const CARD_BRANDS = ['visa', 'mastercard', 'elo', 'amex', 'hipercard', 'unknown'] as const;

export const DOCUMENT_TYPES = ['CPF'] as const;

export const ORDER_STATUSES = ['confirmed', 'awaiting_payment', 'cancelled'] as const;

export const PIX_EXPIRATION_MS = 3_600_000 as const;

export const MAX_INSTALLMENTS = 12 as const;

export const INTEREST_FREE_INSTALLMENTS = 5 as const;

export const CHECKOUT_ERROR_CODES = [
  'checkout.error.fullNameRequired',
  'checkout.error.fullNameTooShort',
  'checkout.error.fullNameTooLong',
  'checkout.error.invalidEmail',
  'checkout.error.invalidPhone',
  'checkout.error.invalidCpf',
  'checkout.error.invalidPostalCode',
  'checkout.error.streetRequired',
  'checkout.error.streetTooLong',
  'checkout.error.numberRequired',
  'checkout.error.numberTooLong',
  'checkout.error.invalidComplement',
  'checkout.error.complementTooLong',
  'checkout.error.neighborhoodRequired',
  'checkout.error.neighborhoodTooLong',
  'checkout.error.cityRequired',
  'checkout.error.cityTooLong',
  'checkout.error.invalidState',
  'checkout.error.invalidCardNumber',
  'checkout.error.cardholderRequired',
  'checkout.error.cardholderTooLong',
  'checkout.error.invalidCardExpiry',
  'checkout.error.cardExpired',
  'checkout.error.invalidCvv',
  'checkout.error.invalidCvvAmex',
  'checkout.error.invalidInstallments',
] as const;

export type CheckoutErrorCode = (typeof CHECKOUT_ERROR_CODES)[number];
