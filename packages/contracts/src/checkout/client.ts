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
  SHIPPING_METHOD_CODES,
  SUPPORTED_CURRENCY_CODES,
  type CheckoutErrorCode,
} from '../primitives.js';
import type { MoneyDTO, ShippingMethodCode, SupportedCurrency } from '../catalog/public.js';
import type {
  CardBrand,
  CheckoutDocument,
  CreateOrderRequestDTO,
  CreateOrderRequestInput,
  DocumentType,
  MaskedCheckoutDocumentDTO,
  OrderAddressDTO,
  OrderConfirmationDTO,
  OrderCreditCardPaymentSummaryDTO,
  OrderCustomerSummaryDTO,
  OrderLineItemDTO,
  OrderPaymentSummaryDTO,
  OrderPixPaymentSummaryDTO,
  OrderPricingSummaryDTO,
  OrderStatus,
  PaymentMethod,
} from './public.js';

export {
  BRAZIL_UFS,
  CARD_BRANDS,
  CHECKOUT_ERROR_CODES,
  DOCUMENT_TYPES,
  INTEREST_FREE_INSTALLMENTS,
  MAX_INSTALLMENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PIX_EXPIRATION_MS,
};

export type {
  CardBrand,
  CheckoutDocument,
  CheckoutErrorCode,
  CreateOrderRequestDTO,
  CreateOrderRequestInput,
  DocumentType,
  MaskedCheckoutDocumentDTO,
  MoneyDTO,
  OrderAddressDTO,
  OrderConfirmationDTO,
  OrderCreditCardPaymentSummaryDTO,
  OrderCustomerSummaryDTO,
  OrderLineItemDTO,
  OrderPaymentSummaryDTO,
  OrderPixPaymentSummaryDTO,
  OrderPricingSummaryDTO,
  OrderStatus,
  PaymentMethod,
  ShippingMethodCode,
  SupportedCurrency,
};

const ELO_6_DIGIT_PREFIXES = new Set([
  '401178',
  '401179',
  '431274',
  '438935',
  '451416',
  '457393',
  '457631',
  '457632',
  '504175',
  '627780',
  '636297',
  '636368',
  '636369',
]);

const ELO_6_DIGIT_RANGES: readonly (readonly [number, number])[] = [
  [506699, 506778],
  [509000, 509999],
  [650031, 650033],
  [650035, 650051],
  [650405, 650439],
  [650485, 650538],
  [650541, 650598],
  [650700, 650718],
  [650720, 650727],
  [650901, 650978],
  [651652, 651679],
  [655000, 655019],
  [655021, 655058],
];

const HIPERCARD_BIN_REGEX = /^(?:606282|3841(?:00|40|60)|637(?:095|568|599|609|612))/;
const CARD_EXPIRY_REGEX = /^(0[1-9]|1[0-2])\/(\d{2})$/;
const EXTRA_INSTALLMENT_RATE_STEP_BPS = 150;

function isEloBin(digits: string): boolean {
  if (digits.startsWith('509')) {
    return true;
  }

  if (digits.length < 6) {
    return false;
  }

  const prefix6 = digits.slice(0, 6);
  if (ELO_6_DIGIT_PREFIXES.has(prefix6)) {
    return true;
  }

  const bin6 = Number(prefix6);
  return ELO_6_DIGIT_RANGES.some(([min, max]) => bin6 >= min && bin6 <= max);
}

/**
 * Validates a Brazilian CPF using strict mod-11 check digits and rejects repeated-digit sequences.
 */
export function isValidCpf(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  let sum1 = 0;
  for (let i = 0; i < 9; i += 1) {
    sum1 += (digits.charCodeAt(i) - 48) * (10 - i);
  }
  const rem1 = (sum1 * 10) % 11;
  const check1 = rem1 === 10 ? 0 : rem1;
  if (check1 !== digits.charCodeAt(9) - 48) {
    return false;
  }

  let sum2 = 0;
  for (let i = 0; i < 10; i += 1) {
    sum2 += (digits.charCodeAt(i) - 48) * (11 - i);
  }
  const rem2 = (sum2 * 10) % 11;
  const check2 = rem2 === 10 ? 0 : rem2;
  return check2 === digits.charCodeAt(10) - 48;
}

/**
 * Validates a payment card number (13-19 digits) using the standard Luhn mod-10 algorithm.
 */
export function isValidLuhn(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = digits.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Detects a card brand from BIN prefixes, checking specific Brazilian/Amex prefixes before broad
 * Visa (`4`) and Mastercard (`5`/`2`) ranges.
 */
export function detectCardBrand(cardNumber: string): CardBrand {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length === 0) {
    return 'unknown';
  }

  if (isEloBin(digits)) {
    return 'elo';
  }

  if (HIPERCARD_BIN_REGEX.test(digits)) {
    return 'hipercard';
  }

  if (/^3[47]/.test(digits)) {
    return 'amex';
  }

  if (/^5[1-5]/.test(digits)) {
    return 'mastercard';
  }

  if (digits.length >= 4) {
    const bin4 = Number(digits.slice(0, 4));
    if (bin4 >= 2221 && bin4 <= 2720) {
      return 'mastercard';
    }
  }

  if (digits.startsWith('4')) {
    return 'visa';
  }

  return 'unknown';
}

/**
 * Single credit card installment tier computed strictly in integer cents.
 */
export interface InstallmentOption {
  count: number;
  interestRatePercent: number;
  firstInstallmentCents: number;
  installmentCents: number;
  hasRemainder: boolean;
  interestCents: number;
  totalCents: number;
}

/**
 * Computes deterministic 1x..maxInstallments tiers strictly in integer cents.
 * Tiers 1x..5x are interest-free; 6x..12x add deterministic incremental interest and distribute
 * any division remainder onto the first installment so `first + rest * (count - 1) === totalCents`.
 */
export function calculateInstallmentSchedule(
  baseTotalCents: number,
  maxInstallments: number = MAX_INSTALLMENTS,
): InstallmentOption[] {
  const safeBaseCents = Math.max(0, Math.round(baseTotalCents));
  const cappedMax = Math.max(1, Math.min(MAX_INSTALLMENTS, Math.floor(maxInstallments)));
  const options: InstallmentOption[] = [];

  for (let count = 1; count <= cappedMax; count += 1) {
    const rateBps =
      count <= INTEREST_FREE_INSTALLMENTS
        ? 0
        : (count - INTEREST_FREE_INSTALLMENTS) * EXTRA_INSTALLMENT_RATE_STEP_BPS;
    const interestRatePercent = rateBps === 0 ? 0 : rateBps / 100;
    const interestCents = rateBps === 0 ? 0 : Math.round((safeBaseCents * rateBps) / 10_000);
    const totalCents = safeBaseCents + interestCents;
    const installmentCents = Math.floor(totalCents / count);
    const remainderCents = totalCents % count;
    const firstInstallmentCents = installmentCents + remainderCents;

    options.push({
      count,
      interestRatePercent,
      firstInstallmentCents,
      installmentCents,
      hasRemainder: remainderCents > 0,
      interestCents,
      totalCents,
    });
  }

  return options;
}

function isCardExpiryNotPast(expiry: string, referenceDate: Date = new Date()): boolean {
  const match = CARD_EXPIRY_REGEX.exec(expiry);
  if (!match) {
    return false;
  }

  const month = Number(match[1]);
  const fullYear = 2000 + Number(match[2]);
  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth() + 1;

  return fullYear > currentYear || (fullYear === currentYear && month >= currentMonth);
}

const creditCardPaymentFormSchema = z
  .object({
    method: z.literal('credit_card'),
    cardNumber: z
      .string({ error: 'checkout.error.invalidCardNumber' })
      .trim()
      .transform((val) => val.replace(/\D/g, ''))
      .refine((digits) => isValidLuhn(digits), {
        error: 'checkout.error.invalidCardNumber',
      }),
    cardholderName: z
      .string({ error: 'checkout.error.cardholderRequired' })
      .trim()
      .min(2, { error: 'checkout.error.cardholderRequired' })
      .max(120, { error: 'checkout.error.cardholderTooLong' }),
    expiry: z
      .string({ error: 'checkout.error.invalidCardExpiry' })
      .trim()
      .superRefine((val, ctx) => {
        if (!CARD_EXPIRY_REGEX.test(val)) {
          ctx.addIssue({
            code: 'custom',
            message: 'checkout.error.invalidCardExpiry',
          });
          return;
        }
        if (!isCardExpiryNotPast(val)) {
          ctx.addIssue({
            code: 'custom',
            message: 'checkout.error.cardExpired',
          });
        }
      }),
    cvv: z
      .string({ error: 'checkout.error.invalidCvv' })
      .trim()
      .transform((val) => val.replace(/\D/g, '')),
    installments: z
      .number({ error: 'checkout.error.invalidInstallments' })
      .int({ error: 'checkout.error.invalidInstallments' })
      .min(1, { error: 'checkout.error.invalidInstallments' })
      .max(MAX_INSTALLMENTS, { error: 'checkout.error.invalidInstallments' }),
  })
  .superRefine((card, ctx) => {
    const brand = detectCardBrand(card.cardNumber);
    const isValidCvv = brand === 'amex' ? /^\d{4}$/.test(card.cvv) : /^\d{3}$/.test(card.cvv);
    if (!isValidCvv) {
      ctx.addIssue({
        code: 'custom',
        path: ['cvv'],
        message: brand === 'amex' ? 'checkout.error.invalidCvvAmex' : 'checkout.error.invalidCvv',
      });
    }
  });

/**
 * Canonical Zod 4 checkout form schema shared across storefront form validation and tests.
 * Refinements emit stable `CHECKOUT_ERROR_CODES` strings translated reactively in the UI.
 */
export const checkoutFormSchema = z.object({
  customer: z.object({
    fullName: z
      .string({ error: 'checkout.error.fullNameRequired' })
      .trim()
      .max(120, { error: 'checkout.error.fullNameTooLong' })
      .superRefine((val, ctx) => {
        if (val.length === 0) {
          ctx.addIssue({
            code: 'custom',
            message: 'checkout.error.fullNameRequired',
          });
          return;
        }
        if (val.length < 2) {
          ctx.addIssue({
            code: 'custom',
            message: 'checkout.error.fullNameTooShort',
          });
        }
      }),
    email: z
      .string({ error: 'checkout.error.invalidEmail' })
      .trim()
      .pipe(
        z
          .email({ error: 'checkout.error.invalidEmail' })
          .max(254, { error: 'checkout.error.invalidEmail' }),
      ),
    phone: z
      .string({ error: 'checkout.error.invalidPhone' })
      .trim()
      .transform((val) => {
        const digits = val.replace(/\D/g, '');
        if (digits.length === 10 || digits.length === 11) {
          return `+55${digits}`;
        }
        if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
          return `+${digits}`;
        }
        return digits;
      })
      .refine((normalized) => /^\+55\d{10,11}$/.test(normalized), {
        error: 'checkout.error.invalidPhone',
      }),
    document: z.discriminatedUnion('type', [
      z.object({
        type: z.literal('CPF'),
        value: z
          .string({ error: 'checkout.error.invalidCpf' })
          .trim()
          .transform((val) => val.replace(/\D/g, ''))
          .refine((digits) => isValidCpf(digits), {
            error: 'checkout.error.invalidCpf',
          }),
      }),
    ]),
  }),
  address: z.object({
    country: z.literal('BR').default('BR'),
    postalCode: z
      .string({ error: 'checkout.error.invalidPostalCode' })
      .trim()
      .transform((val) => val.replace(/\D/g, ''))
      .refine((digits) => /^\d{8}$/.test(digits), {
        error: 'checkout.error.invalidPostalCode',
      }),
    street: z
      .string({ error: 'checkout.error.streetRequired' })
      .trim()
      .min(2, { error: 'checkout.error.streetRequired' })
      .max(160, { error: 'checkout.error.streetTooLong' }),
    number: z
      .string({ error: 'checkout.error.numberRequired' })
      .trim()
      .min(1, { error: 'checkout.error.numberRequired' })
      .max(30, { error: 'checkout.error.numberTooLong' }),
    complement: z
      .string({ error: 'checkout.error.invalidComplement' })
      .trim()
      .max(120, { error: 'checkout.error.complementTooLong' })
      .nullable()
      .optional(),
    neighborhood: z
      .string({ error: 'checkout.error.neighborhoodRequired' })
      .trim()
      .min(2, { error: 'checkout.error.neighborhoodRequired' })
      .max(120, { error: 'checkout.error.neighborhoodTooLong' }),
    city: z
      .string({ error: 'checkout.error.cityRequired' })
      .trim()
      .min(2, { error: 'checkout.error.cityRequired' })
      .max(120, { error: 'checkout.error.cityTooLong' }),
    state: z
      .string({ error: 'checkout.error.invalidState' })
      .trim()
      .transform((val) => val.toUpperCase())
      .pipe(z.enum(BRAZIL_UFS, { error: 'checkout.error.invalidState' })),
  }),
  payment: z.discriminatedUnion('method', [
    z.object({
      method: z.literal('pix'),
    }),
    creditCardPaymentFormSchema,
  ]),
});

export type CheckoutFormInput = z.input<typeof checkoutFormSchema>;
export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

const clientSupportedCurrencySchema = z.enum(SUPPORTED_CURRENCY_CODES);
const clientShippingMethodCodeSchema = z.enum(SHIPPING_METHOD_CODES);
const clientCardBrandSchema = z.enum(CARD_BRANDS);
const clientDocumentTypeSchema = z.enum(DOCUMENT_TYPES);
const clientOrderStatusSchema = z.enum(ORDER_STATUSES);

const clientMoneySchema = z.toZod<MoneyDTO>()(
  z.object({
    amount: z.number().int().nonnegative(),
    currency: clientSupportedCurrencySchema,
  }),
);

export const clientMaskedCheckoutDocumentSchema = z.toZod<MaskedCheckoutDocumentDTO>()(
  z.object({
    type: clientDocumentTypeSchema,
    maskedValue: z.string().min(1),
  }),
);

export const clientOrderCustomerSummaryDtoSchema = z.toZod<OrderCustomerSummaryDTO>()(
  z.object({
    fullName: z.string().min(1),
    email: z.email(),
    phone: z.string().min(1),
    document: clientMaskedCheckoutDocumentSchema,
  }),
);

export const clientOrderAddressDtoSchema = z.toZod<OrderAddressDTO>()(
  z.object({
    country: z.literal('BR'),
    postalCode: z.string().regex(/^\d{8}$/),
    street: z.string().min(1),
    number: z.string().min(1),
    complement: z.string().nullable(),
    neighborhood: z.string().min(1),
    city: z.string().min(1),
    state: z.enum(BRAZIL_UFS),
  }),
);

export const clientOrderLineItemDtoSchema = z.toZod<OrderLineItemDTO>()(
  z.object({
    productId: z.uuid(),
    slug: z.string().min(1),
    categorySlug: z.string().min(1),
    name: z.string().min(1),
    imageUrl: z.string().nullable(),
    quantity: z.number().int().positive(),
    unitPrice: clientMoneySchema,
    lineTotal: clientMoneySchema,
  }),
);

export const clientOrderPricingSummaryDtoSchema = z.toZod<OrderPricingSummaryDTO>()(
  z.object({
    subtotal: clientMoneySchema,
    discount: clientMoneySchema,
    shipping: clientMoneySchema,
    installmentInterest: clientMoneySchema,
    total: clientMoneySchema,
    promoCode: z.string().nullable(),
  }),
);

export const clientOrderPixPaymentSummaryDtoSchema = z.toZod<OrderPixPaymentSummaryDTO>()(
  z.object({
    method: z.literal('pix'),
    pixCode: z.string().min(1),
    qrSvgData: z.string().min(1),
    expiresAt: z.iso.datetime(),
  }),
);

export const clientOrderCreditCardPaymentSummaryDtoSchema =
  z.toZod<OrderCreditCardPaymentSummaryDTO>()(
    z.object({
      method: z.literal('credit_card'),
      brand: clientCardBrandSchema,
      last4: z.string().regex(/^\d{4}$/),
      cardholderName: z.string().min(1),
      installments: z.number().int().min(1).max(MAX_INSTALLMENTS),
      firstInstallmentCents: z.number().int().nonnegative(),
      installmentCents: z.number().int().nonnegative(),
      hasRemainder: z.boolean(),
      interestRatePercent: z.number().nonnegative(),
      interestCents: z.number().int().nonnegative(),
      totalCents: z.number().int().nonnegative(),
    }),
  );

export const clientOrderPaymentSummaryDtoSchema = z.toZod<OrderPaymentSummaryDTO>()(
  z.discriminatedUnion('method', [
    clientOrderPixPaymentSummaryDtoSchema,
    clientOrderCreditCardPaymentSummaryDtoSchema,
  ]),
);

/**
 * Tolerant client-side order confirmation DTO schema (`z.object` strips unknown keys)
 * maintaining strict parity with server-side `orderConfirmationDtoSchema`.
 */
export const clientOrderConfirmationDtoSchema = z.toZod<OrderConfirmationDTO>()(
  z.object({
    orderId: z.uuid(),
    orderNumber: z.string().min(1),
    status: clientOrderStatusSchema,
    createdAt: z.iso.datetime(),
    currency: clientSupportedCurrencySchema,
    shippingMethod: clientShippingMethodCodeSchema,
    orderNote: z.string().nullable(),
    customer: clientOrderCustomerSummaryDtoSchema,
    address: clientOrderAddressDtoSchema,
    items: z.array(clientOrderLineItemDtoSchema).min(1),
    pricing: clientOrderPricingSummaryDtoSchema,
    payment: clientOrderPaymentSummaryDtoSchema,
  }),
);

/**
 * Tolerant schema for external ViaCEP lookup payloads.
 */
export const clientViaCepResponseSchema = z.object({
  erro: z.union([z.boolean(), z.string()]).optional(),
  logradouro: z.string().optional(),
  bairro: z.string().optional(),
  localidade: z.string().optional(),
  uf: z.string().optional(),
});

export type ClientViaCepResponse = z.infer<typeof clientViaCepResponseSchema>;
