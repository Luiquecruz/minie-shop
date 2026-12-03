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
export const CART_STORAGE_LOCK_NAME = 'minieshop:cart-storage';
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

export interface PersistedCartItemsSnapshot {
  raw: string | null;
  items: CartItem[];
  corrupted: boolean;
  readError: boolean;
}

export const DEFAULT_CART_LOCK_TIMEOUT_MS = 1500;

let inTabLockTail: Promise<void> = Promise.resolve();
let isSynchronousCartCommitActive = false;
let pendingLockSaveGetter: (() => CartItem[]) | null = null;
let unloadFlushListenersAttached = false;

const flushPendingLockSaveOnUnload = (): void => {
  if (!pendingLockSaveGetter) {
    return;
  }
  const getter = pendingLockSaveGetter;
  pendingLockSaveGetter = null;
  savePersistedCartItems(getter());
};

const ensureUnloadFlushListeners = (): void => {
  if (unloadFlushListenersAttached || typeof window === 'undefined') {
    return;
  }
  unloadFlushListenersAttached = true;
  window.addEventListener('pagehide', flushPendingLockSaveOnUnload);
  window.addEventListener('beforeunload', flushPendingLockSaveOnUnload);
};

/**
 * Pure parser for a raw `minieshop_cart` string (from `localStorage` or `StorageEvent.newValue`).
 * Distinguishes valid empty storage (`raw === null`) from malformed/legacy payloads (`corrupted === true`).
 */
export const parsePersistedCartItemsRaw = (
  raw: string | null,
): PersistedCartItemsSnapshot => {
  if (!raw) {
    return { raw: null, items: [], corrupted: false, readError: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error: unknown) {
    console.warn('Failed to parse cart items from storage:', error);
    return { raw: null, items: [], corrupted: true, readError: false };
  }

  const envelope = persistedCartEnvelopeSchema.safeParse(parsed);
  if (envelope.success) {
    return {
      raw,
      items: envelope.data.items.filter(isValidCartItem),
      corrupted: false,
      readError: false,
    };
  }

  return { raw: null, items: [], corrupted: true, readError: false };
};

/**
 * Safely reads the raw `localStorage` string for `CART_ITEMS_STORAGE_KEY`,
 * returning `readError: true` if storage access is denied (e.g. SecurityError).
 */
export const tryReadRawCartStorage = (): {
  raw: string | null;
  readError: boolean;
} => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return {
        raw: window.localStorage.getItem(CART_ITEMS_STORAGE_KEY),
        readError: false,
      };
    }
  } catch (error: unknown) {
    console.warn('Failed to read raw cart items from localStorage:', error);
    return { raw: null, readError: true };
  }
  return { raw: null, readError: false };
};

/**
 * Marks a strictly synchronous Redux dispatch + persistence section while a cart lock
 * is already held so Redux listener writes commit synchronously without deadlocking.
 */
export const runInsideSynchronousCartCommit = (fn: () => void): void => {
  const prev = isSynchronousCartCommitActive;
  isSynchronousCartCommitActive = true;
  try {
    fn();
  } finally {
    isSynchronousCartCommitActive = prev;
  }
};

function acquireNativeOrDirectLock<T>(
  task: () => Promise<T> | T,
  signal?: AbortSignal,
): Promise<T> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
  ) {
    if (signal) {
      return navigator.locks.request(
        CART_STORAGE_LOCK_NAME,
        { signal },
        () => task(),
      );
    }
    return navigator.locks.request(CART_STORAGE_LOCK_NAME, () => task());
  }
  return Promise.resolve().then(() => task());
}

/**
 * Coordinates async cart storage operations across both an in-tab FIFO queue
 * (never bypassed across `await` boundaries) and the browser Web Locks API (`Baseline 2024+`).
 */
export function withCartStorageLock<T>(
  task: () => Promise<T> | T,
): Promise<T> {
  const run = inTabLockTail.then(() => acquireNativeOrDirectLock(task));
  inTabLockTail = run.then(
    () => {},
    () => {},
  );
  return run;
}

/**
 * Bounded lock acquisition used by post-order reconciliation so a stall in another tab
 * holding `CART_STORAGE_LOCK_NAME` never blocks confirmation navigation indefinitely.
 */
export async function withBoundedCartStorageLock(
  task: () => Promise<void> | void,
  timeoutMs = DEFAULT_CART_LOCK_TIMEOUT_MS,
): Promise<{ acquired: boolean }> {
  const abortController = new AbortController();
  let timedOut = false;
  let started = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<boolean>((resolve) => {
    timerId = setTimeout(() => {
      if (started) {
        return;
      }
      timedOut = true;
      abortController.abort();
      resolve(false);
    }, timeoutMs);
  });

  const lockPromise = (() => {
    const run = inTabLockTail.then(() => {
      if (timedOut) {
        return false;
      }
      return Promise.race([
        acquireNativeOrDirectLock(async () => {
          if (timedOut) {
            return false;
          }
          started = true;
          await task();
          return true;
        }, abortController.signal).catch(() => false),
        timeoutPromise,
      ]);
    });
    inTabLockTail = run.then(
      () => {},
      () => {},
    );
    return run;
  })();

  try {
    const acquired = await Promise.race([
      lockPromise.catch(() => false),
      timeoutPromise,
    ]);
    return { acquired };
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

/**
 * Reads both the raw `localStorage` payload and validated v2 cart items so callers can
 * verify post-read storage immutability before committing reconciled changes.
 * Purges malformed JSON or legacy v1 payloads safely so corrupted bytes never break cleanup.
 */
export const readPersistedCartItemsSnapshot = (): PersistedCartItemsSnapshot => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(CART_ITEMS_STORAGE_KEY);
      if (raw) {
        const snapshot = parsePersistedCartItemsRaw(raw);
        if (!snapshot.corrupted) {
          return snapshot;
        }

        // Legacy v1, incompatible schema version, or malformed JSON: discard safely
        window.localStorage.removeItem(CART_ITEMS_STORAGE_KEY);
        return snapshot;
      }
    }
  } catch (error: unknown) {
    console.warn('Failed to read cart items from localStorage:', error);
    return { raw: null, items: [], corrupted: false, readError: true };
  }
  return { raw: null, items: [], corrupted: false, readError: false };
};

/**
 * Safely reads versioned (v2) persisted cart line items from localStorage.
 * Legacy v1 snapshots (unversioned arrays with numeric IDs and float prices)
 * are discarded safely and cleared so the cart starts cleanly on the API schema.
 */
export const loadPersistedCartItems = (): CartItem[] =>
  readPersistedCartItemsSnapshot().items;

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
 * Coordinates Redux listener cart writes under `CART_STORAGE_LOCK_NAME` when Web Locks
 * are available, flushing any pending lock-queued save synchronously on `pagehide`/`beforeunload`
 * so ordinary edits are never lost on page reload, while writing synchronously inside
 * `runInsideSynchronousCartCommit` and jsdom tests.
 */
export const saveCartItemsWithLock = (getLatestItems: () => CartItem[]): void => {
  if (
    isSynchronousCartCommitActive ||
    typeof navigator === 'undefined' ||
    !navigator.locks ||
    typeof navigator.locks.request !== 'function'
  ) {
    pendingLockSaveGetter = null;
    savePersistedCartItems(getLatestItems());
    return;
  }

  pendingLockSaveGetter = getLatestItems;
  ensureUnloadFlushListeners();

  void withCartStorageLock(() => {
    const activeGetter = pendingLockSaveGetter ?? getLatestItems;
    pendingLockSaveGetter = null;
    savePersistedCartItems(activeGetter());
  }).catch(() => {});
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
