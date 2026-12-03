import { z } from 'zod';
import {
  BRAZIL_UFS,
  CARD_BRANDS,
  CHECKOUT_ERROR_CODES,
  DOCUMENT_TYPES,
  INTEREST_FREE_INSTALLMENTS,
  MAX_INSTALLMENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PIX_EXPIRATION_MS,
} from '../primitives.js';
import {
  moneySchema,
  shippingMethodCodeSchema,
  supportedCurrencySchema,
} from '../catalog/public.js';
import { brazilPhoneSchema, brazilPostalCodeSchema, brazilUfSchema } from '../identity/public.js';

export {
  CARD_BRANDS,
  CHECKOUT_ERROR_CODES,
  DOCUMENT_TYPES,
  INTEREST_FREE_INSTALLMENTS,
  MAX_INSTALLMENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PIX_EXPIRATION_MS,
};

export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const cardBrandSchema = z.enum(CARD_BRANDS);

export type CardBrand = z.infer<typeof cardBrandSchema>;

export const documentTypeSchema = z.enum(DOCUMENT_TYPES);

export type DocumentType = z.infer<typeof documentTypeSchema>;

export const orderStatusSchema = z.enum(ORDER_STATUSES);

export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const checkoutDocumentSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('CPF'),
    value: z.string().regex(/^\d{11}$/, { error: 'CPF must contain 11 digits' }),
  }),
]);

export type CheckoutDocument = z.infer<typeof checkoutDocumentSchema>;

export const maskedCheckoutDocumentSchema = z.strictObject({
  type: documentTypeSchema,
  maskedValue: z.string().min(1),
});

export type MaskedCheckoutDocumentDTO = z.infer<typeof maskedCheckoutDocumentSchema>;

export const checkoutAddressInputSchema = z.strictObject({
  country: z.literal('BR').default('BR'),
  postalCode: brazilPostalCodeSchema,
  street: z.string().trim().min(2, { error: 'Street is required' }).max(160),
  number: z.string().trim().min(1, { error: 'Number is required' }).max(30),
  complement: z.string().trim().max(120).nullable().optional(),
  neighborhood: z.string().trim().min(2, { error: 'Neighborhood is required' }).max(120),
  city: z.string().trim().min(2, { error: 'City is required' }).max(120),
  state: brazilUfSchema,
});

export type CheckoutAddressInput = z.input<typeof checkoutAddressInputSchema>;
export type CheckoutAddressNormalized = z.infer<typeof checkoutAddressInputSchema>;

export const orderAddressDtoSchema = z.strictObject({
  country: z.literal('BR'),
  postalCode: z.string().regex(/^\d{8}$/),
  street: z.string().min(1),
  number: z.string().min(1),
  complement: z.string().nullable(),
  neighborhood: z.string().min(1),
  city: z.string().min(1),
  state: z.enum(BRAZIL_UFS),
});

export type OrderAddressDTO = z.infer<typeof orderAddressDtoSchema>;

export const createOrderItemRequestSchema = z.strictObject({
  productId: z.uuid({ error: 'productId must be a valid UUID' }),
  quantity: z.number().int().min(1).max(10_000),
});

export type CreateOrderItemRequestDTO = z.infer<typeof createOrderItemRequestSchema>;

export const createOrderPaymentRequestSchema = z.discriminatedUnion('method', [
  z.strictObject({
    method: z.literal('pix'),
  }),
  z.strictObject({
    method: z.literal('credit_card'),
    brand: cardBrandSchema,
    last4: z.string().regex(/^\d{4}$/, { error: 'Card last4 must be 4 digits' }),
    cardholderName: z.string().trim().min(2).max(120),
    installments: z.number().int().min(1).max(MAX_INSTALLMENTS),
    simulateDecline: z.boolean().optional(),
  }),
]);

export type CreateOrderPaymentRequestDTO = z.infer<typeof createOrderPaymentRequestSchema>;

export const createOrderCustomerRequestSchema = z.strictObject({
  fullName: z.string().trim().min(2, { error: 'Full name is required' }).max(120),
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: 'Invalid email address' }).max(254)),
  phone: brazilPhoneSchema,
  document: checkoutDocumentSchema,
});

export type CreateOrderCustomerRequestDTO = z.infer<typeof createOrderCustomerRequestSchema>;

export const createOrderRequestSchema = z.strictObject({
  currency: supportedCurrencySchema,
  items: z.array(createOrderItemRequestSchema).min(1).max(100),
  shippingMethod: shippingMethodCodeSchema,
  promoCode: z.string().trim().max(40).nullable().optional(),
  orderNote: z.string().trim().max(500).nullable().optional(),
  customer: createOrderCustomerRequestSchema,
  address: checkoutAddressInputSchema,
  payment: createOrderPaymentRequestSchema,
});

export type CreateOrderRequestDTO = z.infer<typeof createOrderRequestSchema>;
export type CreateOrderRequestInput = z.input<typeof createOrderRequestSchema>;

export const orderLineItemDtoSchema = z.strictObject({
  productId: z.uuid(),
  slug: z.string().min(1),
  categorySlug: z.string().min(1),
  name: z.string().min(1),
  imageUrl: z.string().nullable(),
  quantity: z.number().int().positive(),
  unitPrice: moneySchema,
  lineTotal: moneySchema,
});

export type OrderLineItemDTO = z.infer<typeof orderLineItemDtoSchema>;

export const orderPricingSummaryDtoSchema = z.strictObject({
  subtotal: moneySchema,
  discount: moneySchema,
  shipping: moneySchema,
  installmentInterest: moneySchema,
  total: moneySchema,
  promoCode: z.string().nullable(),
});

export type OrderPricingSummaryDTO = z.infer<typeof orderPricingSummaryDtoSchema>;

export const orderPixPaymentSummaryDtoSchema = z.strictObject({
  method: z.literal('pix'),
  pixCode: z.string().min(1),
  qrSvgData: z.string().min(1),
  expiresAt: z.iso.datetime(),
});

export type OrderPixPaymentSummaryDTO = z.infer<typeof orderPixPaymentSummaryDtoSchema>;

export const orderCreditCardPaymentSummaryDtoSchema = z.strictObject({
  method: z.literal('credit_card'),
  brand: cardBrandSchema,
  last4: z.string().regex(/^\d{4}$/),
  cardholderName: z.string().min(1),
  installments: z.number().int().min(1).max(MAX_INSTALLMENTS),
  firstInstallmentCents: z.number().int().nonnegative(),
  installmentCents: z.number().int().nonnegative(),
  hasRemainder: z.boolean(),
  interestRatePercent: z.number().nonnegative(),
  interestCents: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
});

export type OrderCreditCardPaymentSummaryDTO = z.infer<
  typeof orderCreditCardPaymentSummaryDtoSchema
>;

export const orderPaymentSummaryDtoSchema = z.discriminatedUnion('method', [
  orderPixPaymentSummaryDtoSchema,
  orderCreditCardPaymentSummaryDtoSchema,
]);

export type OrderPaymentSummaryDTO = z.infer<typeof orderPaymentSummaryDtoSchema>;

export const orderCustomerSummaryDtoSchema = z.strictObject({
  fullName: z.string().min(1),
  email: z.email(),
  phone: z.string().min(1),
  document: maskedCheckoutDocumentSchema,
});

export type OrderCustomerSummaryDTO = z.infer<typeof orderCustomerSummaryDtoSchema>;

export const orderConfirmationDtoSchema = z.strictObject({
  orderId: z.uuid(),
  orderNumber: z.string().min(1),
  status: orderStatusSchema,
  createdAt: z.iso.datetime(),
  currency: supportedCurrencySchema,
  shippingMethod: shippingMethodCodeSchema,
  orderNote: z.string().nullable(),
  customer: orderCustomerSummaryDtoSchema,
  address: orderAddressDtoSchema,
  items: z.array(orderLineItemDtoSchema).min(1),
  pricing: orderPricingSummaryDtoSchema,
  payment: orderPaymentSummaryDtoSchema,
});

export type OrderConfirmationDTO = z.infer<typeof orderConfirmationDtoSchema>;
