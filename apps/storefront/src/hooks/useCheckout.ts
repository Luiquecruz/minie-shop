import { useCallback, useContext, useEffect, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  clientOrderConfirmationDtoSchema,
  type CardBrand,
  type CheckoutDocument,
  type CreateOrderRequestInput,
  type DocumentType,
  type OrderConfirmationDTO,
  type PaymentMethod,
} from '@minieshop/contracts/checkout/client';
import {
  CheckoutServicesContext,
  type CheckoutServicesContextValue,
} from '../context/checkoutServicesContext';
import type { CheckoutCartSnapshot } from '../domain/repositories/CheckoutRepository';
import type { PostalCodeAddress } from '../domain/repositories/PostalCodeLookupPort';
import { ContractViolationError } from '../infrastructure/http/errors';
import { FIVE_MINUTES_MS } from '../query/queryClient';
import { queryKeys } from '../query/queryKeys';
import {
  CART_ITEMS_STORAGE_KEY,
  DEFAULT_CART_LOCK_TIMEOUT_MS,
  parsePersistedCartItemsRaw,
  readPersistedCartItemsSnapshot,
  runInsideSynchronousCartCommit,
  tryReadRawCartStorage,
  withBoundedCartStorageLock,
  withCartStorageLock,
} from '../store/persistence/cartStorage';
import type { CartItem } from '../types';
import type { CartActions } from './useCart';

/**
 * Non-sensitive payment metadata safe to store in TanStack Query `MutationCache` variables.
 * Never includes raw PAN, CVV, or expiry.
 */
export type SanitizedOrderPaymentVariables =
  | { method: 'pix' }
  | {
      method: 'credit_card';
      brand: CardBrand;
      last4: string;
      cardholderName: string;
      installments: number;
      simulateDecline?: boolean;
    };

/**
 * Non-sensitive order submission variables stored in `MutationCache`.
 * Raw tax document values (`document.value`), PAN, and CVV are strictly excluded.
 */
export interface SanitizedCreateOrderVariables {
  idempotencyKey: string;
  currency: CreateOrderRequestInput['currency'];
  items: CreateOrderRequestInput['items'];
  shippingMethod: CreateOrderRequestInput['shippingMethod'];
  promoCode?: string | null;
  orderNote?: string | null;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    documentType: DocumentType;
    maskedDocumentValue: string;
  };
  address: CreateOrderRequestInput['address'];
  payment: SanitizedOrderPaymentVariables;
  cartSnapshot?: CheckoutCartSnapshot;
}

/**
 * Short-lived, submit-scoped sensitive payload kept strictly in a local React ref/closure
 * and cleared immediately upon consumption so raw CPF never enters `MutationCache`.
 */
export interface SensitiveCheckoutPayload {
  document: CheckoutDocument;
}

export interface UseCreateOrderMutationResult {
  submitOrder: (
    variables: SanitizedCreateOrderVariables,
    sensitive: SensitiveCheckoutPayload,
  ) => Promise<OrderConfirmationDTO>;
  isPending: boolean;
  error: Error | null;
  data: OrderConfirmationDTO | undefined;
  reset: () => void;
}

/**
 * Returns injected checkout repository, postal lookup adapter, and regional capabilities.
 */
export function useCheckoutServices(): CheckoutServicesContextValue {
  const ctx = useContext(CheckoutServicesContext);
  if (!ctx) {
    throw new Error(
      'useCheckoutServices must be used within a CheckoutServicesProvider',
    );
  }
  return ctx;
}

/**
 * Safe read-only selector for transient order submission status across layout components
 * such as `MiniCart` (defaults to `false` when mounted outside `CheckoutServicesProvider`).
 */
export function useIsCheckoutSubmitting(): boolean {
  const ctx = useContext(CheckoutServicesContext);
  return ctx?.isSubmittingOrder ?? false;
}

/**
 * Builds an explicitly allowlisted clone of sanitized checkout variables so extra
 * runtime fields (or accidentally attached sensitive fields) never enter `MutationCache`.
 */
function buildAllowlistedOrderVariables(
  variables: SanitizedCreateOrderVariables,
): SanitizedCreateOrderVariables {
  return {
    idempotencyKey: variables.idempotencyKey,
    currency: variables.currency,
    items: variables.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    })),
    shippingMethod: variables.shippingMethod,
    promoCode: variables.promoCode ?? null,
    orderNote: variables.orderNote ?? null,
    customer: {
      fullName: variables.customer.fullName,
      email: variables.customer.email,
      phone: variables.customer.phone,
      documentType: variables.customer.documentType,
      maskedDocumentValue: variables.customer.maskedDocumentValue,
    },
    address: {
      country: variables.address.country,
      postalCode: variables.address.postalCode,
      street: variables.address.street,
      number: variables.address.number,
      complement: variables.address.complement ?? null,
      neighborhood: variables.address.neighborhood,
      city: variables.address.city,
      state: variables.address.state,
    },
    payment:
      variables.payment.method === 'pix'
        ? { method: 'pix' }
        : {
            method: 'credit_card',
            brand: variables.payment.brand,
            last4: variables.payment.last4,
            cardholderName: variables.payment.cardholderName,
            installments: variables.payment.installments,
            ...(variables.payment.simulateDecline !== undefined
              ? { simulateDecline: variables.payment.simulateDecline }
              : {}),
          },
    ...(variables.cartSnapshot
      ? {
          cartSnapshot: {
            items: variables.cartSnapshot.items.map((item) => ({
              productId: item.productId,
              slug: item.slug,
              categorySlug: item.categorySlug,
              name: item.name,
              imageUrl: item.imageUrl,
              quantity: item.quantity,
              unitPrice: {
                amount: item.unitPrice.amount,
                currency: item.unitPrice.currency,
              },
            })),
            subtotalCents: variables.cartSnapshot.subtotalCents,
            discountCents: variables.cartSnapshot.discountCents,
            shippingCents: variables.cartSnapshot.shippingCents,
            promoCode: variables.cartSnapshot.promoCode,
          },
        }
      : {}),
  };
}

/**
 * Order placement mutation configured with `gcTime: 0`, `networkMode: 'always'`, and
 * PCI-safe variable separation: only allowlisted metadata enters TanStack Query's
 * `MutationCache`, while raw `document.value` flows exclusively through an immediate-cleared ref.
 */
export function useCreateOrderMutation(): UseCreateOrderMutationResult {
  const { checkoutRepository, beginSubmittingOrder, endSubmittingOrder } =
    useCheckoutServices();
  const pendingSensitiveRef = useRef<SensitiveCheckoutPayload | null>(null);
  const inFlightRef = useRef(false);
  const hasActiveSubmissionRef = useRef(false);
  const activeAbortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      activeAbortControllerRef.current?.abort();
      activeAbortControllerRef.current = null;
      pendingSensitiveRef.current = null;
      inFlightRef.current = false;
      if (hasActiveSubmissionRef.current) {
        hasActiveSubmissionRef.current = false;
        endSubmittingOrder();
      }
    };
  }, [endSubmittingOrder]);

  const mutation = useMutation<
    OrderConfirmationDTO,
    Error,
    SanitizedCreateOrderVariables
  >({
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    mutationFn: async (variables) => {
      const sensitive = pendingSensitiveRef.current;
      pendingSensitiveRef.current = null;
      if (!sensitive) {
        throw new Error('Missing submit-scoped sensitive checkout payload.');
      }

      const controller = new AbortController();
      activeAbortControllerRef.current = controller;
      if (!hasActiveSubmissionRef.current) {
        hasActiveSubmissionRef.current = true;
        beginSubmittingOrder();
      }

      try {
        const request: CreateOrderRequestInput = {
          currency: variables.currency,
          items: variables.items,
          shippingMethod: variables.shippingMethod,
          promoCode: variables.promoCode ?? null,
          orderNote: variables.orderNote ?? null,
          customer: {
            fullName: variables.customer.fullName,
            email: variables.customer.email,
            phone: variables.customer.phone,
            document: sensitive.document,
          },
          address: variables.address,
          payment:
            variables.payment.method === 'pix'
              ? ({ method: 'pix' } satisfies { method: PaymentMethod })
              : {
                  method: 'credit_card',
                  brand: variables.payment.brand,
                  last4: variables.payment.last4,
                  cardholderName: variables.payment.cardholderName,
                  installments: variables.payment.installments,
                  simulateDecline: variables.payment.simulateDecline,
                },
        };

        const rawOrder = await checkoutRepository.createOrder(request, {
          idempotencyKey: variables.idempotencyKey,
          signal: controller.signal,
          cartSnapshot: variables.cartSnapshot,
        });
        const parsedOrder = clientOrderConfirmationDtoSchema.safeParse(rawOrder);
        if (!parsedOrder.success) {
          throw new ContractViolationError('POST /orders', parsedOrder.error.issues);
        }
        return parsedOrder.data;
      } finally {
        pendingSensitiveRef.current = null;
        if (activeAbortControllerRef.current === controller) {
          activeAbortControllerRef.current = null;
        }
        if (hasActiveSubmissionRef.current) {
          hasActiveSubmissionRef.current = false;
          endSubmittingOrder();
        }
      }
    },
  });

  const submitOrder = useCallback(
    async (
      variables: SanitizedCreateOrderVariables,
      sensitive: SensitiveCheckoutPayload,
    ): Promise<OrderConfirmationDTO> => {
      if (inFlightRef.current || mutation.isPending) {
        throw new Error('Order submission is already in progress.');
      }
      inFlightRef.current = true;
      pendingSensitiveRef.current = sensitive;
      try {
        return await mutation.mutateAsync(
          buildAllowlistedOrderVariables(variables),
        );
      } finally {
        pendingSensitiveRef.current = null;
        inFlightRef.current = false;
      }
    },
    [mutation],
  );

  return {
    submitOrder,
    isPending: mutation.isPending,
    error: mutation.error,
    data: mutation.data,
    reset: mutation.reset,
  };
}

/**
 * Fetches an order confirmation snapshot by ID (`staleTime: 0`, `gcTime: 0`, `networkMode: 'always'`)
 * so Pix expiration status reconciles cleanly across page reloads and offline mock sessions.
 */
export function useOrderConfirmationQuery(orderId: string | undefined) {
  const { checkoutRepository } = useCheckoutServices();
  const normalizedId = orderId?.trim() ?? '';

  return useQuery<OrderConfirmationDTO | null>({
    queryKey: queryKeys.orders.detail(normalizedId),
    queryFn: ({ signal }) =>
      checkoutRepository.getOrderById(normalizedId, { signal }),
    enabled: normalizedId.length > 0,
    networkMode: 'always',
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export const POSTAL_CODE_LOOKUP_TIMEOUT_MS = 2500;

export interface UsePostalCodeLookupResult {
  address: PostalCodeAddress | null;
  queriedPostalCode: string | null;
  isFetching: boolean;
  isError: boolean;
  digits: string;
}

/**
 * Queries the injected `PostalCodeLookupPort` once 8 Brazilian CEP digits are entered
 * and regional postal code auto-fill is enabled, bounded by a hard 2.5s timeout so a
 * slow lookup never blocks manual address entry indefinitely.
 */
export function usePostalCodeLookup(
  postalCodeInput: string,
  enabled = true,
  timeoutMs = POSTAL_CODE_LOOKUP_TIMEOUT_MS,
): UsePostalCodeLookupResult {
  const { postalCodeLookup, regionCapabilities } = useCheckoutServices();
  const digits = postalCodeInput.replace(/\D/g, '');
  const shouldLookup =
    enabled &&
    regionCapabilities.postalCodeLookupEnabled &&
    digits.length === 8;

  const query = useQuery<PostalCodeAddress | null>({
    queryKey: queryKeys.postalCode.lookup(digits),
    queryFn: async ({ signal }) => {
      const timeoutController = new AbortController();
      let timedOut = false;
      let timerId: ReturnType<typeof setTimeout> | null = null;

      const onCallerAbort = () => {
        timeoutController.abort();
      };
      if (signal.aborted) {
        timeoutController.abort();
      } else {
        signal.addEventListener('abort', onCallerAbort, { once: true });
      }

      const timeoutPromise = new Promise<null>((resolve) => {
        timerId = setTimeout(() => {
          timedOut = true;
          timeoutController.abort();
          resolve(null);
        }, timeoutMs);
      });

      try {
        return await Promise.race([
          postalCodeLookup
            .lookup(digits, timeoutController.signal)
            .catch((error: unknown) => {
              if (timedOut && !signal.aborted) {
                return null;
              }
              throw error;
            }),
          timeoutPromise,
        ]);
      } finally {
        if (timerId !== null) {
          clearTimeout(timerId);
        }
        signal.removeEventListener('abort', onCallerAbort);
      }
    },
    enabled: shouldLookup,
    staleTime: (queryState) => (queryState.state.data ? FIVE_MINUTES_MS : 0),
    retry: false,
  });

  return {
    address: shouldLookup ? (query.data ?? null) : null,
    queriedPostalCode: shouldLookup && query.data ? digits : null,
    isFetching: shouldLookup && query.isFetching,
    isError: shouldLookup && query.isError,
    digits,
  };
}

interface FlightItemTracker {
  remainingSubmittedQty: number;
  prevObservedQty: number;
}

interface FlightTrackerState {
  active: boolean;
  queuedForReconciliation: boolean;
  hasCartMutatedDuringSubmit: boolean;
  trackers: Map<string, FlightItemTracker>;
  submittedMap: Map<string, number>;
  prevObservedMap: Map<string, number>;
  cleanupStorageListener: () => void;
}

function observeFlightItems(
  flight: FlightTrackerState,
  nextItems: readonly CartItem[],
): void {
  if (!flight.active) {
    return;
  }

  const nextMap = buildQtyMap(nextItems);
  if (!mapsDiffer(flight.prevObservedMap, nextMap)) {
    return;
  }

  flight.hasCartMutatedDuringSubmit = true;
  for (const [productId, tracker] of flight.trackers.entries()) {
    const nextQty = nextMap.get(productId) ?? 0;
    if (nextQty < tracker.prevObservedQty) {
      tracker.remainingSubmittedQty = Math.max(
        0,
        tracker.remainingSubmittedQty - (tracker.prevObservedQty - nextQty),
      );
    }
    tracker.prevObservedQty = nextQty;
  }
  flight.prevObservedMap = nextMap;
}

function buildQtyMap(items: readonly CartItem[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(item.id, item.quantity);
  }
  return map;
}

function mapsDiffer(a: Map<string, number>, b: Map<string, number>): boolean {
  if (a.size !== b.size) {
    return true;
  }
  for (const [key, value] of a.entries()) {
    if (b.get(key) !== value) {
      return true;
    }
  }
  return false;
}

export interface UseMidFlightCartReconciliationResult {
  beginFlight: (submittedItems: readonly CartItem[]) => void;
  cancelFlight: () => void;
  reconcileAfterSuccess: () => Promise<void>;
}

/**
 * Coordinates mid-flight cart observation (in-tab Redux changes and cross-tab `storage` events)
 * and Web Locks-backed reconciliation after order confirmation without touching frozen `cartSlice.ts`.
 */
export function useMidFlightCartReconciliation(
  cartItems: readonly CartItem[],
  cartActions: Pick<
    CartActions,
    | 'clearCart'
    | 'addToCart'
    | 'closeCart'
    | 'updateQuantity'
    | 'removeFromCart'
    | 'applyCartQuote'
  >,
  lockTimeoutMs = DEFAULT_CART_LOCK_TIMEOUT_MS,
): UseMidFlightCartReconciliationResult {
  const currentCartItemsRef = useRef<readonly CartItem[]>(cartItems);

  const flightRef = useRef<FlightTrackerState>({
    active: false,
    queuedForReconciliation: false,
    hasCartMutatedDuringSubmit: false,
    trackers: new Map(),
    submittedMap: new Map(),
    prevObservedMap: new Map(),
    cleanupStorageListener: () => {},
  });

  useEffect(() => {
    currentCartItemsRef.current = cartItems;
    observeFlightItems(flightRef.current, cartItems);
  }, [cartItems]);

  useEffect(() => {
    return () => {
      const currentFlight = flightRef.current;
      // Preserve a queued reconciliation flight's storage listener until its
      // locked pass completes; clean up immediately if not queued.
      if (!currentFlight.queuedForReconciliation) {
        currentFlight.active = false;
        currentFlight.cleanupStorageListener();
      }
    };
  }, []);

  const beginFlight = useCallback((submittedItems: readonly CartItem[]) => {
    const prevFlight = flightRef.current;
    if (!prevFlight.queuedForReconciliation) {
      prevFlight.active = false;
      prevFlight.cleanupStorageListener();
    }

    const trackers = new Map<string, FlightItemTracker>();
    const submittedMap = new Map<string, number>();
    const prevObservedMap = new Map<string, number>();
    for (const item of submittedItems) {
      trackers.set(item.id, {
        remainingSubmittedQty: item.quantity,
        prevObservedQty: item.quantity,
      });
      submittedMap.set(item.id, item.quantity);
      prevObservedMap.set(item.id, item.quantity);
    }

    const nextFlight: FlightTrackerState = {
      active: true,
      queuedForReconciliation: false,
      hasCartMutatedDuringSubmit: false,
      trackers,
      submittedMap,
      prevObservedMap,
      cleanupStorageListener: () => {},
    };

    if (typeof window !== 'undefined') {
      const handleStorage = (event: StorageEvent): void => {
        if (event.storageArea && event.storageArea !== window.localStorage) {
          return;
        }
        if (event.key !== null && event.key !== CART_ITEMS_STORAGE_KEY) {
          return;
        }
        if (!nextFlight.active) {
          return;
        }
        if (event.key === null) {
          observeFlightItems(nextFlight, []);
          return;
        }
        const parsed = parsePersistedCartItemsRaw(event.newValue);
        observeFlightItems(nextFlight, parsed.items);
      };
      window.addEventListener('storage', handleStorage);
      nextFlight.cleanupStorageListener = () => {
        window.removeEventListener('storage', handleStorage);
      };
    }

    flightRef.current = nextFlight;
  }, []);

  const cancelFlight = useCallback(() => {
    const currentFlight = flightRef.current;
    currentFlight.active = false;
    currentFlight.cleanupStorageListener();
  }, []);

  const reconcileInMemoryFallback = useCallback(
    (flight: FlightTrackerState) => {
      runInsideSynchronousCartCommit(() => {
        if (!flight.hasCartMutatedDuringSubmit) {
          cartActions.clearCart();
          return;
        }
        for (const currentItem of currentCartItemsRef.current) {
          const tracker = flight.trackers.get(currentItem.id);
          if (!tracker || tracker.remainingSubmittedQty <= 0) {
            continue;
          }
          const targetQty = Math.max(
            0,
            currentItem.quantity - tracker.remainingSubmittedQty,
          );
          if (targetQty <= 0) {
            cartActions.removeFromCart(currentItem.id);
          } else if (targetQty !== currentItem.quantity) {
            cartActions.updateQuantity(currentItem.id, targetQty);
          }
        }
      });
    },
    [cartActions],
  );

  const reconcileAfterSuccess = useCallback(async () => {
    const flight = flightRef.current;
    flight.queuedForReconciliation = true;

    const runLockedPass = (): void => {
      try {
        let snapshot = readPersistedCartItemsSnapshot();
        const latestRaw = tryReadRawCartStorage();
        if (
          !snapshot.readError &&
          !snapshot.corrupted &&
          !latestRaw.readError &&
          latestRaw.raw !== snapshot.raw
        ) {
          snapshot = readPersistedCartItemsSnapshot();
        }

        if (snapshot.readError) {
          flight.active = false;
          reconcileInMemoryFallback(flight);
          return;
        }

        const latestItems = snapshot.items;
        const latestQtyMap = buildQtyMap(latestItems);
        // Guard against delayed or missed cross-tab storage events and detect
        // remove-and-readd sequences where final quantities equal submitted ones.
        const hasStorageDiverged =
          snapshot.raw !== null && mapsDiffer(flight.submittedMap, latestQtyMap);
        const hasCrossTabReplacement = Array.from(
          flight.trackers.entries(),
        ).some(
          ([id, tracker]) =>
            tracker.remainingSubmittedQty < (flight.submittedMap.get(id) ?? 0),
        );
        const hadAnyMutation =
          flight.hasCartMutatedDuringSubmit ||
          hasStorageDiverged ||
          hasCrossTabReplacement;

        // Observe the locked snapshot before closing the flight so delayed cross-tab
        // updates (e.g. A: 1 -> local 2 -> cross-tab 1) update `remainingSubmittedQty`.
        observeFlightItems(flight, latestItems);
        flight.active = false;

        runInsideSynchronousCartCommit(() => {
          if (!hadAnyMutation) {
            cartActions.clearCart();
            return;
          }

          const latestById = new Map(latestItems.map((item) => [item.id, item]));
          const currentItems = currentCartItemsRef.current;
          const currentById = new Map(currentItems.map((item) => [item.id, item]));

          for (const currentItem of currentItems) {
            if (!latestById.has(currentItem.id)) {
              cartActions.removeFromCart(currentItem.id);
            }
          }

          let needsOutOfStockSync = false;
          for (const latestItem of latestItems) {
            const existing = currentById.get(latestItem.id);
            if (!existing) {
              if (!latestItem.inStock) {
                needsOutOfStockSync = true;
              }
              // `cartSlice.addToCart` ignores `inStock: false`, so insert as in-stock
              // first and restore `inStock: false` via `applyCartQuote` below.
              cartActions.addToCart(
                {
                  id: latestItem.id,
                  slug: latestItem.slug,
                  categorySlug: latestItem.categorySlug,
                  name: latestItem.name,
                  price: latestItem.price,
                  image: latestItem.image,
                  inStock: true,
                  highlights: [],
                },
                latestItem.quantity,
              );
              cartActions.closeCart();
            } else {
              if (existing.inStock !== latestItem.inStock) {
                needsOutOfStockSync = true;
              }
              if (existing.quantity !== latestItem.quantity) {
                cartActions.updateQuantity(latestItem.id, latestItem.quantity);
              }
            }
          }

          const remainingAfterSubtract: CartItem[] = [];
          for (const latestItem of latestItems) {
            const tracker = flight.trackers.get(latestItem.id);
            const subtractedQty = tracker?.remainingSubmittedQty ?? 0;
            const targetQty = Math.max(0, latestItem.quantity - subtractedQty);
            if (targetQty <= 0) {
              if (tracker && tracker.remainingSubmittedQty > 0) {
                cartActions.removeFromCart(latestItem.id);
              }
            } else {
              if (
                tracker &&
                tracker.remainingSubmittedQty > 0 &&
                targetQty !== latestItem.quantity
              ) {
                cartActions.updateQuantity(latestItem.id, targetQty);
              }
              remainingAfterSubtract.push({ ...latestItem, quantity: targetQty });
            }
          }

          if (needsOutOfStockSync && remainingAfterSubtract.length > 0) {
            const quoteCurrency =
              remainingAfterSubtract[0]?.price.currency ?? 'BRL';
            cartActions.applyCartQuote({
              currency: quoteCurrency,
              items: remainingAfterSubtract.map((item) => ({
                productId: item.id,
                price: item.price,
                inStock: item.inStock,
              })),
              freeShippingThresholdCents: 0,
              shippingOptions: [],
            });
          }
        });
      } finally {
        flight.active = false;
        flight.cleanupStorageListener();
      }
    };

    try {
      const { acquired } = await withBoundedCartStorageLock(
        runLockedPass,
        lockTimeoutMs,
      );

      if (!acquired) {
        // Keep confirmation navigation unblocked while letting the queued lock pass
        // finish once the shared cart lock is released (no premature unlocked writes).
        void withCartStorageLock(runLockedPass).catch(() => {
          flight.active = false;
          flight.cleanupStorageListener();
        });
      }
    } catch {
      flight.active = false;
      flight.cleanupStorageListener();
    }
  }, [cartActions, lockTimeoutMs, reconcileInMemoryFallback]);

  return {
    beginFlight,
    cancelFlight,
    reconcileAfterSuccess,
  };
}
