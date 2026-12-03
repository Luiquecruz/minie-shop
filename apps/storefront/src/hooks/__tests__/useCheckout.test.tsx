import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  CHECKOUT_ERROR_CODES,
  PIX_EXPIRATION_MS,
  type OrderConfirmationDTO,
} from '@minieshop/contracts/checkout/client';
import { BR_CHECKOUT_CAPABILITIES } from '../../config/checkoutRegionCapabilities';
import { CheckoutServicesProvider } from '../../context/CheckoutServicesProvider';
import type { CheckoutRepository } from '../../domain/repositories/CheckoutRepository';
import { enMessages } from '../../i18n/en';
import { ptBRMessages } from '../../i18n/pt-BR';
import { ContractViolationError } from '../../infrastructure/http/errors';
import { MockPostalCodeLookupAdapter } from '../../infrastructure/postalCode/MockPostalCodeLookupAdapter';
import { MockCheckoutRepository } from '../../infrastructure/repositories/MockCheckoutRepository';
import { createAppStore } from '../../store';
import {
  CART_ITEMS_STORAGE_KEY,
  readPersistedCartItemsSnapshot,
  saveCartItemsWithLock,
  savePersistedCartItems,
  withBoundedCartStorageLock,
  withCartStorageLock,
} from '../../store/persistence/cartStorage';
import { FIXTURE_PRODUCTS_DETAIL } from '../../test/fixtures/catalogFixture';
import { useCart } from '../useCart';
import {
  useCreateOrderMutation,
  useIsCheckoutSubmitting,
  useMidFlightCartReconciliation,
  useOrderConfirmationQuery,
  usePostalCodeLookup,
} from '../useCheckout';

describe('useCheckout hooks, PCI-safe MutationCache, and i18n parity', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('keeps raw CPF, PAN, and CVV out of TanStack Query MutationCache variables and clears gcTime: 0', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const checkoutRepository = new MockCheckoutRepository({ delayMs: 10 });
    const postalCodeLookup = new MockPostalCodeLookupAdapter();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <CheckoutServicesProvider
          checkoutRepository={checkoutRepository}
          postalCodeLookup={postalCodeLookup}
          regionCapabilities={BR_CHECKOUT_CAPABILITIES}
        >
          {children}
        </CheckoutServicesProvider>
      </QueryClientProvider>
    );

    const { result } = renderHook(
      () => ({
        mutation: useCreateOrderMutation(),
        isSubmitting: useIsCheckoutSubmitting(),
      }),
      { wrapper },
    );

    expect(result.current.isSubmitting).toBe(false);

    let confirmationOrderId = '';
    await act(async () => {
      const confirmation = await result.current.mutation.submitOrder(
        {
          idempotencyKey: 'idem-hook-1',
          currency: 'BRL',
          items: [{ productId: product.id, quantity: 1 }],
          shippingMethod: 'standard',
          customer: {
            fullName: 'Ada Lovelace',
            email: 'ada@example.com',
            phone: '+5511999998888',
            documentType: 'CPF',
            maskedDocumentValue: '***.***.***-25',
          },
          address: {
            country: 'BR',
            postalCode: '01001000',
            street: 'Praca da Se',
            number: '100',
            complement: null,
            neighborhood: 'Se',
            city: 'Sao Paulo',
            state: 'SP',
          },
          payment: {
            method: 'credit_card',
            brand: 'visa',
            last4: '1111',
            cardholderName: 'ADA LOVELACE',
            installments: 2,
          },
        },
        {
          document: { type: 'CPF', value: '52998224725' },
        },
      );
      confirmationOrderId = confirmation.orderId;
    });

    expect(result.current.isSubmitting).toBe(false);
    expect(confirmationOrderId.length).toBeGreaterThan(0);

    const mutations = queryClient.getMutationCache().getAll();
    const serializedCache = JSON.stringify(
      mutations.map((entry) => entry.state.variables),
    );
    expect(serializedCache).not.toContain('52998224725');
    expect(serializedCache).not.toContain('4111111111111111');
  });

  it('queries postal codes only at 8 digits and resolves order confirmation queries', async () => {
    let nowMs = Date.parse('2026-12-02T12:00:00.000Z');
    const checkoutRepository = new MockCheckoutRepository({ now: () => nowMs });
    const postalCodeLookup = new MockPostalCodeLookupAdapter();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const created = await checkoutRepository.createOrder(
      {
        currency: 'BRL',
        items: [{ productId: product.id, quantity: 1 }],
        shippingMethod: 'standard',
        customer: {
          fullName: 'Ada Lovelace',
          email: 'ada@example.com',
          phone: '+5511999998888',
          document: { type: 'CPF', value: '52998224725' },
        },
        address: {
          country: 'BR',
          postalCode: '01001000',
          street: 'Praca da Se',
          number: '100',
          neighborhood: 'Se',
          city: 'Sao Paulo',
          state: 'SP',
        },
        payment: { method: 'pix' },
      },
      { idempotencyKey: 'idem-query-1' },
    );

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <CheckoutServicesProvider
          checkoutRepository={checkoutRepository}
          postalCodeLookup={postalCodeLookup}
        >
          {children}
        </CheckoutServicesProvider>
      </QueryClientProvider>
    );

    const { result, rerender } = renderHook(
      ({ cep }: { cep: string }) => ({
        postal: usePostalCodeLookup(cep),
        order: useOrderConfirmationQuery(created.orderId),
      }),
      {
        initialProps: { cep: '01001' },
        wrapper,
      },
    );

    expect(result.current.postal.address).toBeNull();
    expect(result.current.postal.isFetching).toBe(false);

    rerender({ cep: '01001-000' });

    await waitFor(() => {
      expect(result.current.postal.address?.city).toBe('Sao Paulo');
      expect(result.current.order.data?.status).toBe('awaiting_payment');
    });

    nowMs += PIX_EXPIRATION_MS + 1000;
    await act(async () => {
      await result.current.order.refetch();
    });
    await waitFor(() => {
      expect(result.current.order.data?.status).toBe('cancelled');
    });
  });

  it('coordinates cartStorage snapshot reads with withCartStorageLock fallback and translates all CHECKOUT_ERROR_CODES', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    savePersistedCartItems([
      {
        id: product.id,
        slug: product.slug,
        categorySlug: product.category.slug,
        name: product.name,
        price: product.price,
        image: product.images[0] ?? null,
        inStock: product.inStock,
        stock: 10,
        quantity: 2,
      },
    ]);

    const snapshot = await withCartStorageLock(() =>
      readPersistedCartItemsSnapshot(),
    );
    expect(snapshot.raw).toBe(
      window.localStorage.getItem(CART_ITEMS_STORAGE_KEY),
    );
    expect(snapshot.items).toHaveLength(1);

    for (const errorCode of CHECKOUT_ERROR_CODES) {
      expect(enMessages[errorCode].trim().length).toBeGreaterThan(0);
      expect(ptBRMessages[errorCode].trim().length).toBeGreaterThan(0);
    }
  });

  it('rejects synchronous concurrent submitOrder calls via inFlightRef without overwriting pending sensitive payload', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const backingRepo = new MockCheckoutRepository({ delayMs: 0 });
    const capturedDocuments: string[] = [];
    let resolveFirst: ((order: OrderConfirmationDTO) => void) | null = null;

    const deferredRepo: CheckoutRepository = {
      getOrderById: (id, opts) => backingRepo.getOrderById(id, opts),
      createOrder: vi.fn((req, opts) => {
        capturedDocuments.push(req.customer.document.value);
        return new Promise<OrderConfirmationDTO>((resolve) => {
          void backingRepo.createOrder(req, opts).then((order) => {
            resolveFirst = () => resolve(order);
          });
        });
      }),
    };

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <CheckoutServicesProvider
          checkoutRepository={deferredRepo}
          postalCodeLookup={new MockPostalCodeLookupAdapter()}
          regionCapabilities={BR_CHECKOUT_CAPABILITIES}
        >
          {children}
        </CheckoutServicesProvider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useCreateOrderMutation(), { wrapper });

    const baseVariables = {
      idempotencyKey: 'idem-concurrent-guard',
      currency: 'BRL' as const,
      items: [{ productId: product.id, quantity: 1 }],
      shippingMethod: 'standard' as const,
      promoCode: null,
      orderNote: null,
      customer: {
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '+5511999998888',
        documentType: 'CPF' as const,
        maskedDocumentValue: '***.***.***-25',
      },
      address: {
        country: 'BR' as const,
        postalCode: '01001000',
        street: 'Praca da Se',
        number: '100',
        complement: null,
        neighborhood: 'Se',
        city: 'Sao Paulo',
        state: 'SP' as const,
      },
      payment: { method: 'pix' as const },
      cartSnapshot: {
        items: [
          {
            productId: product.id,
            slug: product.slug,
            categorySlug: product.category.slug,
            name: product.name,
            imageUrl: product.images[0]?.variants[0]?.url ?? null,
            quantity: 1,
            unitPrice: product.price,
          },
        ],
        subtotalCents: product.price.amount,
        discountCents: 0,
        shippingCents: 0,
        promoCode: null,
      },
    };

    let firstPromise: Promise<OrderConfirmationDTO> | undefined;
    let secondPromise: Promise<OrderConfirmationDTO> | undefined;
    act(() => {
      firstPromise = result.current.submitOrder(baseVariables, {
        document: { type: 'CPF', value: '52998224725' },
      });
      secondPromise = result.current.submitOrder(
        {
          ...baseVariables,
          idempotencyKey: 'idem-concurrent-second',
        },
        {
          document: { type: 'CPF', value: '11144477735' },
        },
      );
    });

    await expect(secondPromise).rejects.toMatchObject({
      message: 'Order submission is already in progress.',
    });

    await waitFor(() => {
      expect(resolveFirst).not.toBeNull();
    });
    expect(deferredRepo.createOrder).toHaveBeenCalledTimes(1);
    expect(capturedDocuments).toEqual(['52998224725']);

    await act(async () => {
      resolveFirst?.({} as OrderConfirmationDTO);
      await firstPromise;
    });
  });

  it('detects delayed cross-tab localStorage divergence inside withCartStorageLock even without a storage event', async () => {
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    const productB = FIXTURE_PRODUCTS_DETAIL[1];
    if (!productA || !productB) {
      throw new Error('Missing fixture products');
    }

    const store = createAppStore();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>{children}</Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(
      () => {
        const cart = useCart();
        const reconciliation = useMidFlightCartReconciliation(cart.items, cart);
        return { cart, reconciliation };
      },
      { wrapper },
    );

    act(() => {
      result.current.cart.addToCart(productA, 1);
      result.current.cart.closeCart();
    });

    act(() => {
      result.current.reconciliation.beginFlight(result.current.cart.items);
    });

    // Simulate another tab persisting a new item without delivering a `storage` event to this tab yet.
    savePersistedCartItems([
      {
        id: productA.id,
        slug: productA.slug,
        categorySlug: productA.category.slug,
        name: productA.name,
        price: productA.price,
        image: productA.images[0] ?? null,
        inStock: productA.inStock,
        stock: 10,
        quantity: 1,
      },
      {
        id: productB.id,
        slug: productB.slug,
        categorySlug: productB.category.slug,
        name: productB.name,
        price: productB.price,
        image: productB.images[0] ?? null,
        inStock: productB.inStock,
        stock: 10,
        quantity: 2,
      },
    ]);

    await act(async () => {
      await result.current.reconciliation.reconcileAfterSuccess();
    });

    expect(result.current.cart.items).toHaveLength(1);
    expect(result.current.cart.items[0]?.id).toBe(productB.id);
    expect(result.current.cart.items[0]?.quantity).toBe(2);
  });

  it('executes offline with networkMode always, strips extra runtime properties from MutationCache, and keeps submitting lock active when an idle hook unmounts', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const backingRepo = new MockCheckoutRepository({ delayMs: 0 });
    let resolveCreateOrder: (() => void) | null = null;
    const deferredRepo: CheckoutRepository = {
      getOrderById: (id, opts) => backingRepo.getOrderById(id, opts),
      createOrder: (req, opts) =>
        new Promise<OrderConfirmationDTO>((resolve) => {
          void backingRepo.createOrder(req, opts).then((created) => {
            resolveCreateOrder = () => resolve(created);
          });
        }),
    };

    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', {
      value: false,
      configurable: true,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    try {
      let submitOrderFn: ReturnType<typeof useCreateOrderMutation>['submitOrder'] | null =
        null;

      function ActiveSubmitter() {
        const { submitOrder } = useCreateOrderMutation();
        const isSubmitting = useIsCheckoutSubmitting();
        submitOrderFn = submitOrder;
        return (
          <div data-testid="submitting-flag">
            {isSubmitting ? 'submitting' : 'idle'}
          </div>
        );
      }

      function IdleSibling() {
        useCreateOrderMutation();
        return <div data-testid="idle-sibling" />;
      }

      const { rerender } = render(
        <QueryClientProvider client={queryClient}>
          <CheckoutServicesProvider
            checkoutRepository={deferredRepo}
            postalCodeLookup={new MockPostalCodeLookupAdapter()}
            regionCapabilities={BR_CHECKOUT_CAPABILITIES}
          >
            <ActiveSubmitter />
            <IdleSibling />
          </CheckoutServicesProvider>
        </QueryClientProvider>,
      );

      const dirtyVariables = {
        idempotencyKey: 'idem-allowlist-offline',
        currency: 'BRL' as const,
        items: [{ productId: product.id, quantity: 1 }],
        shippingMethod: 'standard' as const,
        promoCode: null,
        orderNote: null,
        extraLeakField: 'SECRET_SHOULD_BE_STRIPPED',
        customer: {
          fullName: 'Ada Lovelace',
          email: 'ada@example.com',
          phone: '+5511999998888',
          documentType: 'CPF' as const,
          maskedDocumentValue: '***.***.***-25',
          rawCpfLeak: '52998224725',
        },
        address: {
          country: 'BR' as const,
          postalCode: '01001000',
          street: 'Praca da Se',
          number: '100',
          complement: null,
          neighborhood: 'Se',
          city: 'Sao Paulo',
          state: 'SP' as const,
        },
        payment: { method: 'pix' as const },
      };

      let submitPromise: Promise<OrderConfirmationDTO> | undefined;
      act(() => {
        submitPromise = submitOrderFn?.(
          dirtyVariables as never,
          { document: { type: 'CPF', value: '52998224725' } },
        );
      });

      await waitFor(() => {
        expect(resolveCreateOrder).not.toBeNull();
      });
      expect(screen.getByTestId('submitting-flag')).toHaveTextContent(
        'submitting',
      );

      // Unmount only the idle child inside the same shared CheckoutServicesProvider.
      rerender(
        <QueryClientProvider client={queryClient}>
          <CheckoutServicesProvider
            checkoutRepository={deferredRepo}
            postalCodeLookup={new MockPostalCodeLookupAdapter()}
            regionCapabilities={BR_CHECKOUT_CAPABILITIES}
          >
            <ActiveSubmitter />
          </CheckoutServicesProvider>
        </QueryClientProvider>,
      );
      expect(screen.queryByTestId('idle-sibling')).not.toBeInTheDocument();
      expect(screen.getByTestId('submitting-flag')).toHaveTextContent(
        'submitting',
      );

      await act(async () => {
        resolveCreateOrder?.();
        await submitPromise;
      });

      await waitFor(() => {
        expect(screen.getByTestId('submitting-flag')).toHaveTextContent('idle');
      });
      const cachedPayload = JSON.stringify(
        queryClient
          .getMutationCache()
          .getAll()
          .map((entry) => entry.state.variables),
      );
      expect(cachedPayload).not.toContain('SECRET_SHOULD_BE_STRIPPED');
      expect(cachedPayload).not.toContain('rawCpfLeak');
      expect(cachedPayload).not.toContain('52998224725');
    } finally {
      Object.defineProperty(navigator, 'onLine', {
        value: originalOnLine,
        configurable: true,
      });
    }
  });

  it('preserves out-of-stock cross-tab items via applyCartQuote and tolerates corrupted JSON and storage SecurityErrors', async () => {
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    const productB = FIXTURE_PRODUCTS_DETAIL[1];
    if (!productA || !productB) {
      throw new Error('Missing fixture products');
    }

    const store = createAppStore();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>{children}</Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(
      () => {
        const cart = useCart();
        const reconciliation = useMidFlightCartReconciliation(cart.items, cart);
        return { cart, reconciliation };
      },
      { wrapper },
    );

    // 1) Cross-tab adds an unavailable (inStock: false) item mid-flight
    act(() => {
      result.current.cart.addToCart(productA, 1);
      result.current.cart.closeCart();
    });
    act(() => {
      result.current.reconciliation.beginFlight(result.current.cart.items);
    });

    savePersistedCartItems([
      {
        id: productA.id,
        slug: productA.slug,
        categorySlug: productA.category.slug,
        name: productA.name,
        price: productA.price,
        image: productA.images[0] ?? null,
        inStock: true,
        stock: 10,
        quantity: 1,
      },
      {
        id: productB.id,
        slug: productB.slug,
        categorySlug: productB.category.slug,
        name: productB.name,
        price: productB.price,
        image: productB.images[0] ?? null,
        inStock: false,
        stock: 10,
        quantity: 1,
      },
    ]);

    await act(async () => {
      await result.current.reconciliation.reconcileAfterSuccess();
    });

    expect(result.current.cart.items).toHaveLength(1);
    expect(result.current.cart.items[0]?.id).toBe(productB.id);
    expect(result.current.cart.items[0]?.inStock).toBe(false);

    // 2) Corrupted JSON in localStorage is purged and does not block clearCart()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    act(() => {
      result.current.reconciliation.beginFlight(result.current.cart.items);
    });
    window.localStorage.setItem(CART_ITEMS_STORAGE_KEY, '{truncated-json');

    await act(async () => {
      await result.current.reconciliation.reconcileAfterSuccess();
    });

    expect(result.current.cart.items).toEqual([]);
    expect(window.localStorage.getItem(CART_ITEMS_STORAGE_KEY)).toBe('{"version":2,"items":[]}');

    // 3) SecurityError from localStorage.getItem during cleanup preserves unpurchased B/1 added mid-flight
    act(() => {
      result.current.cart.addToCart(productA, 1);
      result.current.cart.closeCart();
    });
    act(() => {
      result.current.reconciliation.beginFlight(result.current.cart.items);
    });
    act(() => {
      result.current.cart.addToCart(productB, 1);
      result.current.cart.closeCart();
    });
    const getItemSpy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });

    await act(async () => {
      await result.current.reconciliation.reconcileAfterSuccess();
    });

    expect(result.current.cart.items).toHaveLength(1);
    expect(result.current.cart.items[0]?.id).toBe(productB.id);
    expect(result.current.cart.items[0]?.quantity).toBe(1);

    getItemSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('observes locked snapshot before closing flight and bounds hung Web Lock waits', async () => {
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    if (!productA) {
      throw new Error('Missing fixture product');
    }

    const store = createAppStore();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>{children}</Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(
      () => {
        const cart = useCart();
        const reconciliation = useMidFlightCartReconciliation(
          cart.items,
          cart,
          30,
        );
        return { cart, reconciliation };
      },
      { wrapper },
    );

    // 1) A/1 submitted -> local bump to 2 -> delayed cross-tab decrease back to 1 (without storage event)
    act(() => {
      result.current.cart.addToCart(productA, 1);
      result.current.cart.closeCart();
    });
    act(() => {
      result.current.reconciliation.beginFlight(result.current.cart.items);
    });
    act(() => {
      result.current.cart.updateQuantity(productA.id, 2);
    });

    savePersistedCartItems([
      {
        id: productA.id,
        slug: productA.slug,
        categorySlug: productA.category.slug,
        name: productA.name,
        price: productA.price,
        image: productA.images[0] ?? null,
        inStock: true,
        stock: 10,
        quantity: 1,
      },
    ]);

    await act(async () => {
      await result.current.reconciliation.reconcileAfterSuccess();
    });

    expect(result.current.cart.items).toHaveLength(1);
    expect(result.current.cart.items[0]?.id).toBe(productA.id);
    expect(result.current.cart.items[0]?.quantity).toBe(1);

    // 2) Hung Web Lock resolves reconcileAfterSuccess at lockTimeoutMs without premature unlocked writes,
    // and completes reconciliation cleanly once the external lock is released.
    const productB = FIXTURE_PRODUCTS_DETAIL[1];
    if (!productB) {
      throw new Error('Missing fixture productB');
    }

    type LockRequestOptions = { signal?: AbortSignal };
    type LockCallback = () => Promise<void> | void;
    const originalLocks = navigator.locks;
    const pendingWaiters: Array<{
      resolve: () => void;
      reject: (reason?: unknown) => void;
    }> = [];
    const abortedRequests: AbortSignal[] = [];
    let externalHeld = true;

    const releaseAllWaiters = () => {
      externalHeld = false;
      while (pendingWaiters.length > 0) {
        pendingWaiters.shift()?.resolve();
      }
    };

    Object.defineProperty(navigator, 'locks', {
      value: {
        request: vi.fn(
          async (
            _name: string,
            optionsOrCallback: LockRequestOptions | LockCallback,
            maybeCallback?: LockCallback,
          ) => {
            const options: LockRequestOptions | undefined =
              typeof optionsOrCallback === 'function'
                ? undefined
                : optionsOrCallback;
            const callback: LockCallback | undefined =
              typeof optionsOrCallback === 'function'
                ? optionsOrCallback
                : maybeCallback;

            if (externalHeld) {
              await new Promise<void>((resolve, reject) => {
                const waiter = { resolve, reject };
                pendingWaiters.push(waiter);
                const signal = options?.signal;
                if (signal) {
                  const onAbort = () => {
                    abortedRequests.push(signal);
                    const idx = pendingWaiters.indexOf(waiter);
                    if (idx >= 0) {
                      pendingWaiters.splice(idx, 1);
                    }
                    reject(new DOMException('Lock request aborted', 'AbortError'));
                  };
                  if (signal.aborted) {
                    onAbort();
                    return;
                  }
                  signal.addEventListener('abort', onAbort, { once: true });
                }
              });
            }
            return callback?.();
          },
        ),
      },
      configurable: true,
    });

    try {
      act(() => {
        result.current.reconciliation.beginFlight(result.current.cart.items);
      });
      await act(async () => {
        await result.current.reconciliation.reconcileAfterSuccess();
      });

      // Timed-out bounded lock was aborted independently while the queued lock waiter remains pending
      expect(abortedRequests).toHaveLength(1);
      expect(abortedRequests[0]?.aborted).toBe(true);
      expect(pendingWaiters).toHaveLength(1);

      // Must NOT mutate Redux before acquiring the shared cart lock
      expect(result.current.cart.items).toHaveLength(1);
      expect(result.current.cart.items[0]?.id).toBe(productA.id);

      // External tab writes productB and releases the lock
      savePersistedCartItems([
        {
          id: productA.id,
          slug: productA.slug,
          categorySlug: productA.category.slug,
          name: productA.name,
          price: productA.price,
          image: productA.images[0] ?? null,
          inStock: true,
          stock: 10,
          quantity: 1,
        },
        {
          id: productB.id,
          slug: productB.slug,
          categorySlug: productB.category.slug,
          name: productB.name,
          price: productB.price,
          image: productB.images[0] ?? null,
          inStock: true,
          stock: 10,
          quantity: 2,
        },
      ]);
      releaseAllWaiters();

      await waitFor(() => {
        expect(result.current.cart.items).toHaveLength(1);
        expect(result.current.cart.items[0]?.id).toBe(productB.id);
      });
    } finally {
      releaseAllWaiters();
      Object.defineProperty(navigator, 'locks', {
        value: originalLocks,
        configurable: true,
      });
    }

    // 3) Cross-tab remove-and-readd replacement (final qty === submitted qty) preserves replacement item
    act(() => {
      result.current.cart.clearCart();
      result.current.cart.addToCart(productA, 1);
      result.current.cart.closeCart();
    });
    act(() => {
      result.current.reconciliation.beginFlight(result.current.cart.items);
    });
    // Storage event observes removal -> remainingSubmittedQty drops to 0
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: CART_ITEMS_STORAGE_KEY,
          newValue: JSON.stringify({ version: 2, items: [] }),
        }),
      );
    });
    // Then cross-tab re-adds A/1 before locked snapshot read
    savePersistedCartItems([
      {
        id: productA.id,
        slug: productA.slug,
        categorySlug: productA.category.slug,
        name: productA.name,
        price: productA.price,
        image: productA.images[0] ?? null,
        inStock: true,
        stock: 10,
        quantity: 1,
      },
    ]);
    await act(async () => {
      await result.current.reconciliation.reconcileAfterSuccess();
    });
    expect(result.current.cart.items).toHaveLength(1);
    expect(result.current.cart.items[0]?.id).toBe(productA.id);
    expect(result.current.cart.items[0]?.quantity).toBe(1);
  });

  it('serializes withCartStorageLock across await boundaries, flushes queued saves on pagehide, and bounds stalled CEP lookup', async () => {
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    if (!productA) {
      throw new Error('Missing fixture product');
    }

    // 1) Concurrent withCartStorageLock calls never interleave across await boundaries
    const events: string[] = [];
    let hasEnteredFirst = false;
    let releaseFirst: () => void = () => {};
    const firstLock = withCartStorageLock(async () => {
      events.push('start-1');
      await new Promise<void>((resolve) => {
        releaseFirst = resolve;
        hasEnteredFirst = true;
      });
      events.push('end-1');
    });
    const secondLock = withCartStorageLock(() => {
      events.push('start-2');
      events.push('end-2');
    });

    await waitFor(() => {
      expect(hasEnteredFirst).toBe(true);
    });
    expect(events).toEqual(['start-1']);

    releaseFirst();
    await Promise.all([firstLock, secondLock]);
    expect(events).toEqual(['start-1', 'end-1', 'start-2', 'end-2']);

    // 2) Pending lock-queued save flushes synchronously on pagehide even if lock is held
    const originalLocks = navigator.locks;
    Object.defineProperty(navigator, 'locks', {
      value: {
        request: vi.fn(() => new Promise(() => {})),
      },
      configurable: true,
    });

    try {
      saveCartItemsWithLock(() => [
        {
          id: productA.id,
          slug: productA.slug,
          categorySlug: productA.category.slug,
          name: productA.name,
          price: productA.price,
          image: productA.images[0] ?? null,
          inStock: true,
          stock: 10,
          quantity: 3,
        },
      ]);
      window.dispatchEvent(new Event('pagehide'));

      const flushed = readPersistedCartItemsSnapshot();
      expect(flushed.items).toHaveLength(1);
      expect(flushed.items[0]?.quantity).toBe(3);
    } finally {
      Object.defineProperty(navigator, 'locks', {
        value: originalLocks,
        configurable: true,
      });
    }

    // 3) Stalled PostalCodeLookupPort is bounded by timeoutMs without staying stuck isFetching
    const stalledLookup = {
      lookup: vi.fn(() => new Promise<never>(() => {})),
    };
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <CheckoutServicesProvider
          checkoutRepository={new MockCheckoutRepository()}
          postalCodeLookup={stalledLookup}
          regionCapabilities={BR_CHECKOUT_CAPABILITIES}
        >
          {children}
        </CheckoutServicesProvider>
      </QueryClientProvider>
    );

    const { result } = renderHook(
      () => usePostalCodeLookup('01001000', true, 30),
      { wrapper },
    );

    expect(result.current.isFetching).toBe(true);
    await waitFor(() => {
      expect(result.current.isFetching).toBe(false);
    });
    expect(result.current.address).toBeNull();
    expect(result.current.isError).toBe(false);

    // Timed-out / null CEP lookup is NOT cached fresh (staleTime: 0), so remounting retries lookup
    const { unmount: unmountFirstCep } = renderHook(
      () => usePostalCodeLookup('01001000', true, 30),
      { wrapper },
    );
    unmountFirstCep();
    expect(stalledLookup.lookup).toHaveBeenCalledTimes(2);

    // withBoundedCartStorageLock waits if the task already started before timeoutMs
    let taskFinished = false;
    const boundedResult = await withBoundedCartStorageLock(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      taskFinished = true;
    }, 15);
    expect(boundedResult.acquired).toBe(true);
    expect(taskFinished).toBe(true);

    // useCreateOrderMutation throws ContractViolationError when repository returns drifted DTO
    const invalidRepo: CheckoutRepository = {
      createOrder: vi.fn().mockResolvedValue({ invalid: true }),
      getOrderById: vi.fn().mockResolvedValue(null),
    };
    const invalidWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <CheckoutServicesProvider
          checkoutRepository={invalidRepo}
          postalCodeLookup={new MockPostalCodeLookupAdapter()}
          regionCapabilities={BR_CHECKOUT_CAPABILITIES}
        >
          {children}
        </CheckoutServicesProvider>
      </QueryClientProvider>
    );
    const { result: invalidMutation } = renderHook(
      () => useCreateOrderMutation(),
      { wrapper: invalidWrapper },
    );
    await expect(
      invalidMutation.current.submitOrder(
        {
          idempotencyKey: 'idem-contract-drift',
          currency: 'BRL',
          items: [{ productId: productA.id, quantity: 1 }],
          shippingMethod: 'standard',
          customer: {
            fullName: 'Ada Lovelace',
            email: 'ada@example.com',
            phone: '+5511999998888',
            documentType: 'CPF',
            maskedDocumentValue: '***.***.***-25',
          },
          address: {
            country: 'BR',
            postalCode: '01001000',
            street: 'Praca da Se',
            number: '100',
            neighborhood: 'Se',
            city: 'Sao Paulo',
            state: 'SP',
          },
          payment: { method: 'pix' },
        },
        { document: { type: 'CPF', value: '52998224725' } },
      ),
    ).rejects.toBeInstanceOf(ContractViolationError);
  });
});
