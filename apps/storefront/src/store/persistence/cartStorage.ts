import {
  clientImageDtoSchema,
  clientMoneySchema,
} from '@minieshop/contracts/catalog/client';
import { SHIPPING_METHOD_CODES } from '@minieshop/contracts/primitives';
import { z } from 'zod';
import type {
  AppliedCoupon,
  CartItem,
  ShippingMethodId,
} from '../../types';
import { PROMO_COUPONS } from '../slices/cartConstants';

export const CART_ITEMS_STORAGE_KEY = 'minieshop_cart';
export const CART_PREFS_STORAGE_KEY = 'minieshop_cart_prefs';
export const CART_STORAGE_VERSION = 2;

export interface PersistedCartEnvelopeV2 {
  version: typeof CART_STORAGE_VERSION;
  items: CartItem[];
}

export interface PersistedCartPrefs {
  appliedCoupon: AppliedCoupon | null;
  shippingMethod: ShippingMethodId;
  orderNote: string;
}

const DEFAULT_PREFS: PersistedCartPrefs = {
  appliedCoupon: null,
  shippingMethod: 'standard',
  orderNote: '',
};

const nonEmptyTrimmedStringSchema = z
  .string()
  .refine((val) => val.trim().length > 0);

const cartItemSchema = z
  .object({
    id: nonEmptyTrimmedStringSchema,
    slug: nonEmptyTrimmedStringSchema,
    categorySlug: nonEmptyTrimmedStringSchema,
    name: nonEmptyTrimmedStringSchema,
    price: clientMoneySchema,
    image: clientImageDtoSchema.nullable(),
    inStock: z.boolean(),
    stock: z.number().int().min(1),
    quantity: z.number().int().min(1),
  })
  .refine((item) => item.quantity <= item.stock);

const persistedCartEnvelopeSchema = z.object({
  version: z.literal(CART_STORAGE_VERSION),
  items: z.array(z.unknown()),
});

const shippingMethodIdSchema = z.enum(SHIPPING_METHOD_CODES);

const persistedCouponSchema = z
  .object({
    code: z.string(),
    label: z.string(),
    discountPercent: z.number().finite().gt(0).max(100).optional(),
    freeShipping: z.boolean().optional(),
  })
  .transform((val): AppliedCoupon | null => {
    const normalizedCode = val.code.trim().toUpperCase();
    return Object.hasOwn(PROMO_COUPONS, normalizedCode)
      ? (PROMO_COUPONS[normalizedCode] ?? null)
      : null;
  });

const persistedCartPrefsSchema = z.object({
  appliedCoupon: persistedCouponSchema.catch(null),
  shippingMethod: shippingMethodIdSchema.catch('standard'),
  orderNote: z
    .string()
    .transform((note) => note.slice(0, 200))
    .catch(''),
});

export const isValidCartItem = (item: unknown): item is CartItem =>
  cartItemSchema.safeParse(item).success;

export const isShippingMethodId = (value: unknown): value is ShippingMethodId =>
  shippingMethodIdSchema.safeParse(value).success;

/**
 * Safely reads versioned (v2) persisted cart line items from localStorage.
 * Legacy v1 snapshots (unversioned arrays with numeric IDs and float prices)
 * are discarded safely and cleared so the cart starts cleanly on the API schema.
 */
export const loadPersistedCartItems = (): CartItem[] => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(CART_ITEMS_STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        const envelope = persistedCartEnvelopeSchema.safeParse(parsed);
        if (envelope.success) {
          return envelope.data.items.filter(isValidCartItem);
        }

        // Legacy v1 or incompatible schema version: discard safely
        window.localStorage.removeItem(CART_ITEMS_STORAGE_KEY);
      }
    }
  } catch (error: unknown) {
    console.warn('Failed to read cart items from localStorage:', error);
  }
  return [];
};

/**
 * Safely persists versioned (v2) cart line items to localStorage.
 */
export const savePersistedCartItems = (items: CartItem[]): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const envelope: PersistedCartEnvelopeV2 = {
        version: CART_STORAGE_VERSION,
        items,
      };
      window.localStorage.setItem(CART_ITEMS_STORAGE_KEY, JSON.stringify(envelope));
    }
  } catch (error: unknown) {
    console.warn('Failed to persist cart items to localStorage:', error);
  }
};

/**
 * Safely reads persisted cart checkout preferences (coupon, shipping, note) from localStorage.
 */
export const loadPersistedCartPrefs = (): PersistedCartPrefs => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(CART_PREFS_STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        const prefs = persistedCartPrefsSchema.safeParse(parsed);
        if (prefs.success) {
          return prefs.data;
        }
      }
    }
  } catch (error: unknown) {
    console.warn('Failed to read cart preferences from localStorage:', error);
  }
  return DEFAULT_PREFS;
};

/**
 * Safely persists cart checkout preferences to localStorage.
 */
export const savePersistedCartPrefs = (prefs: PersistedCartPrefs): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CART_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch (error: unknown) {
    console.warn('Failed to persist cart preferences to localStorage:', error);
  }
};
