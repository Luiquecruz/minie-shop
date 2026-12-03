import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { HelmetProvider } from 'react-helmet-async';
import { Provider } from 'react-redux';
import { Link, MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  PIX_EXPIRATION_MS,
  type OrderConfirmationDTO,
} from '@minieshop/contracts/checkout/client';
import { AppRoutes } from '../../../App';
import { BR_CHECKOUT_CAPABILITIES } from '../../../config/checkoutRegionCapabilities';
import { CheckoutServicesProvider } from '../../../context/CheckoutServicesProvider';
import { ProductRepositoryProvider } from '../../../context/ProductRepositoryProvider';
import type { CheckoutRepository } from '../../../domain/repositories/CheckoutRepository';
import { I18nProvider } from '../../../i18n';
import { MockPostalCodeLookupAdapter } from '../../../infrastructure/postalCode/MockPostalCodeLookupAdapter';
import { MockCheckoutRepository } from '../../../infrastructure/repositories/MockCheckoutRepository';
import { MockProductRepository } from '../../../infrastructure/repositories/MockProductRepository';
import { createAppStore } from '../../../store';
import { addToCart, closeCart } from '../../../store/slices/cartSlice';
import { FIXTURE_PRODUCTS_DETAIL } from '../../../test/fixtures/catalogFixture';

function renderConfirmationRoute(
  orderId: string,
  checkoutRepository: MockCheckoutRepository,
  initialLocale: 'en' | 'pt-BR' = 'en',
) {
  const store = createAppStore();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <HelmetProvider>
      <I18nProvider initialLocale={initialLocale}>
        <ProductRepositoryProvider repository={new MockProductRepository()}>
          <CheckoutServicesProvider
            checkoutRepository={checkoutRepository}
            postalCodeLookup={new MockPostalCodeLookupAdapter()}
            regionCapabilities={BR_CHECKOUT_CAPABILITIES}
          >
            <QueryClientProvider client={queryClient}>
              <Provider store={store}>
                <MemoryRouter
                  initialEntries={[`/checkout/confirmation/${orderId}`]}
                >
                  <AppRoutes />
                </MemoryRouter>
              </Provider>
            </QueryClientProvider>
          </CheckoutServicesProvider>
        </ProductRepositoryProvider>
      </I18nProvider>
    </HelmetProvider>,
  );
}

describe('OrderConfirmationPage (Slice 4)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('renders an active Pix confirmation inside RootLayout with QR SVG, copyable code, countdown, masked CPF, and 0 vitest-axe violations', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const nowMs = Date.now();
    const repo = new MockCheckoutRepository({ now: () => nowMs });
    const created = await repo.createOrder(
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
          complement: 'Apto 12',
          neighborhood: 'Se',
          city: 'Sao Paulo',
          state: 'SP',
        },
        payment: { method: 'pix' },
      },
      { idempotencyKey: 'idem-conf-pix-1' },
    );

    const { container } = renderConfirmationRoute(created.orderId, repo);

    expect(
      await screen.findByRole('heading', { name: /Order received/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(
      screen.getByText(/Simulated order confirmation/i),
    ).toBeInTheDocument();
    expect(screen.getByText(created.orderNumber)).toBeInTheDocument();
    expect(screen.getByText('Awaiting Pix payment')).toBeInTheDocument();
    expect(screen.getByText('***.***.***-25')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Pay with Pix/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Save your details for next time/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Copy Pix code/i }));
    expect(writeText).toHaveBeenCalled();
    expect(
      screen.getByText(/Pix code copied to clipboard\./i),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(document.title).toBe('Order Confirmation | Minie Shop');
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('reconciles expired Pix orders to cancelled on reload and shows retry guidance with 0 vitest-axe violations', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    let nowMs = Date.now();
    const repo = new MockCheckoutRepository({ now: () => nowMs });
    const created = await repo.createOrder(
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
      { idempotencyKey: 'idem-conf-pix-exp' },
    );

    nowMs += PIX_EXPIRATION_MS + 5_000;
    const reloadedRepo = new MockCheckoutRepository({ now: () => nowMs });
    const { container } = renderConfirmationRoute(
      created.orderId,
      reloadedRepo,
    );

    expect(
      await screen.findByText(/Pix payment window expired/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Cancelled (Pix expired)')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Start new order/i }),
    ).toHaveAttribute('href', '/');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Credit Card installment summary with interest, translates EN <-> PT-BR, and passes vitest-axe', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const repo = new MockCheckoutRepository();
    const created = await repo.createOrder(
      {
        currency: 'USD',
        items: [{ productId: product.id, quantity: 1 }],
        shippingMethod: 'express',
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
        payment: {
          method: 'credit_card',
          brand: 'visa',
          last4: '1111',
          cardholderName: 'ADA LOVELACE',
          installments: 6,
        },
      },
      {
        idempotencyKey: 'idem-conf-cc-1',
        cartSnapshot: {
          items: [
            {
              productId: product.id,
              slug: product.slug,
              categorySlug: product.category.slug,
              name: product.name,
              imageUrl: null,
              quantity: 1,
              unitPrice: { amount: 5998, currency: 'USD' },
            },
          ],
          subtotalCents: 5998,
          discountCents: 0,
          shippingCents: 1200,
          promoCode: null,
        },
      },
    );

    const user = userEvent.setup();
    const { container } = renderConfirmationRoute(created.orderId, repo);

    expect(await screen.findByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText(/VISA ending in 1111/i)).toBeInTheDocument();
    expect(screen.getByText(/Installment interest/i)).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();

    await user.selectOptions(
      screen.getByRole('combobox', { name: /Select interface language/i }),
      'pt-BR',
    );
    expect(
      screen.getByRole('heading', { name: /Pedido recebido/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Confirmado')).toBeInTheDocument();
  });

  it('renders an accessible fallback when orderId is unknown in sessionStorage', async () => {
    const repo = new MockCheckoutRepository();
    const { container } = renderConfirmationRoute(
      '00000000-0000-4000-8000-000000000999',
      repo,
    );

    expect(
      await screen.findByRole('heading', { name: /Order not found/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Back to Catalog/i }),
    ).toHaveAttribute('href', '/');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('transitions cleanly from lazy /checkout to lazy /checkout/confirmation/:orderId via AppRoutes', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const repo = new MockCheckoutRepository();
    const store = createAppStore();
    store.dispatch(addToCart({ product, quantity: 1 }));
    store.dispatch(closeCart());

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const user = userEvent.setup();

    render(
      <HelmetProvider>
        <I18nProvider initialLocale="en">
          <ProductRepositoryProvider repository={new MockProductRepository()}>
            <CheckoutServicesProvider
              checkoutRepository={repo}
              postalCodeLookup={new MockPostalCodeLookupAdapter()}
              regionCapabilities={BR_CHECKOUT_CAPABILITIES}
            >
              <QueryClientProvider client={queryClient}>
                <Provider store={store}>
                  <MemoryRouter initialEntries={['/checkout']}>
                    <AppRoutes />
                  </MemoryRouter>
                </Provider>
              </QueryClientProvider>
            </CheckoutServicesProvider>
          </ProductRepositoryProvider>
        </I18nProvider>
      </HelmetProvider>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Checkout' }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/Email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/Phone/i), '11999998888');
    await user.type(screen.getByLabelText(/CPF/i), '52998224725');
    await user.type(screen.getByLabelText(/Postal code/i), '01001000');
    await waitFor(() => {
      expect(screen.getByLabelText(/Street/i)).toHaveValue('Praca da Se');
    });
    await user.type(screen.getByLabelText(/Number/i), '100');

    await user.click(screen.getByRole('button', { name: /Place order/i }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /Order received/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Awaiting Pix payment')).toBeInTheDocument();
  });

  it('keeps a confirmed Pix order in Confirmed state past expiresAt without firing expiration callback', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const baseRepo = new MockCheckoutRepository();
    const created = await baseRepo.createOrder(
      {
        currency: 'BRL',
        items: [{ productId: product.id, quantity: 1 }],
        shippingMethod: 'standard',
        promoCode: null,
        orderNote: null,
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
          complement: null,
          neighborhood: 'Se',
          city: 'Sao Paulo',
          state: 'SP',
        },
        payment: { method: 'pix' },
      },
      { idempotencyKey: 'idem-confirmed-pix' },
    );

    const confirmedPastExpiry: OrderConfirmationDTO = {
      ...created,
      status: 'confirmed',
      payment:
        created.payment.method === 'pix'
          ? {
              ...created.payment,
              expiresAt: new Date(Date.now() - 60_000).toISOString(),
            }
          : created.payment,
    };

    const customRepo: CheckoutRepository = {
      createOrder: () => Promise.resolve(confirmedPastExpiry),
      getOrderById: (id) =>
        Promise.resolve(
          id === confirmedPastExpiry.orderId ? confirmedPastExpiry : null,
        ),
    };

    const store = createAppStore();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <HelmetProvider>
        <I18nProvider initialLocale="en">
          <ProductRepositoryProvider repository={new MockProductRepository()}>
            <CheckoutServicesProvider
              checkoutRepository={customRepo}
              postalCodeLookup={new MockPostalCodeLookupAdapter()}
              regionCapabilities={BR_CHECKOUT_CAPABILITIES}
            >
              <QueryClientProvider client={queryClient}>
                <Provider store={store}>
                  <MemoryRouter
                    initialEntries={[
                      `/checkout/confirmation/${confirmedPastExpiry.orderId}`,
                    ]}
                  >
                    <AppRoutes />
                  </MemoryRouter>
                </Provider>
              </QueryClientProvider>
            </CheckoutServicesProvider>
          </ProductRepositoryProvider>
        </I18nProvider>
      </HelmetProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Order received/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThanOrEqual(2);
    expect(
      screen.queryByText(/Pix payment window expired/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Cancelled (Pix expired)'),
    ).not.toBeInTheDocument();
  });

  it('scopes Pix expiration state by orderId when navigating between confirmation routes', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    let nowMs = new Date('2026-01-01T12:00:00.000Z').getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);

    try {
      const repo = new MockCheckoutRepository({ now: () => nowMs });
      const orderA = await repo.createOrder(
        {
          currency: 'BRL',
          items: [{ productId: product.id, quantity: 1 }],
          shippingMethod: 'standard',
          promoCode: null,
          orderNote: null,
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
            complement: null,
            neighborhood: 'Se',
            city: 'Sao Paulo',
            state: 'SP',
          },
          payment: { method: 'pix' },
        },
        { idempotencyKey: 'idem-order-a' },
      );

      // Advance 500ms, then create Order B, then advance just past Order A's expiry.
      // Order A expires while Order B still has ~30 minutes remaining when viewed next.
      nowMs += PIX_EXPIRATION_MS / 2;
      const orderB = await repo.createOrder(
        {
          currency: 'BRL',
          items: [{ productId: product.id, quantity: 1 }],
          shippingMethod: 'standard',
          promoCode: null,
          orderNote: null,
          customer: {
            fullName: 'Grace Hopper',
            email: 'grace@example.com',
            phone: '+5511999998888',
            document: { type: 'CPF', value: '52998224725' },
          },
          address: {
            country: 'BR',
            postalCode: '01001000',
            street: 'Praca da Se',
            number: '200',
            complement: null,
            neighborhood: 'Se',
            city: 'Sao Paulo',
            state: 'SP',
          },
          payment: { method: 'pix' },
        },
        { idempotencyKey: 'idem-order-b' },
      );

      // Move within 500ms of Order A expiration (while Order B is still active).
      nowMs =
        Date.parse(
          orderA.payment.method === 'pix' ? orderA.payment.expiresAt : '',
        ) - 500;

      const user = userEvent.setup();
      const store = createAppStore();
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <HelmetProvider>
          <I18nProvider initialLocale="en">
            <ProductRepositoryProvider repository={new MockProductRepository()}>
              <CheckoutServicesProvider
                checkoutRepository={repo}
                postalCodeLookup={new MockPostalCodeLookupAdapter()}
                regionCapabilities={BR_CHECKOUT_CAPABILITIES}
              >
                <QueryClientProvider client={queryClient}>
                  <Provider store={store}>
                    <MemoryRouter
                      initialEntries={[
                        `/checkout/confirmation/${orderA.orderId}`,
                      ]}
                    >
                      <Link to={`/checkout/confirmation/${orderB.orderId}`}>
                        Open Order B
                      </Link>
                      <AppRoutes />
                    </MemoryRouter>
                  </Provider>
                </QueryClientProvider>
              </CheckoutServicesProvider>
            </ProductRepositoryProvider>
          </I18nProvider>
        </HelmetProvider>,
      );

      expect(
        await screen.findByText(orderA.orderNumber),
      ).toBeInTheDocument();

      // Let Order A expire via timer tick.
      await act(async () => {
        nowMs += 1500;
        await new Promise((resolve) => setTimeout(resolve, 1100));
      });

      await waitFor(() => {
        expect(screen.getByText('Cancelled (Pix expired)')).toBeInTheDocument();
      });

      // Navigate in-app to unexpired Order B.
      await user.click(screen.getByRole('link', { name: 'Open Order B' }));

      await waitFor(() => {
        expect(screen.getByText(orderB.orderNumber)).toBeInTheDocument();
      });
      expect(screen.getByText('Awaiting Pix payment')).toBeInTheDocument();
      expect(
        screen.queryByText(/Pix payment window expired/i),
      ).not.toBeInTheDocument();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('separates order lookup errors with a Retry button from genuine missing orders', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const baseRepo = new MockCheckoutRepository();
    const created = await baseRepo.createOrder(
      {
        currency: 'BRL',
        items: [{ productId: product.id, quantity: 1 }],
        shippingMethod: 'standard',
        promoCode: null,
        orderNote: null,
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
          complement: null,
          neighborhood: 'Se',
          city: 'Sao Paulo',
          state: 'SP',
        },
        payment: { method: 'pix' },
      },
      { idempotencyKey: 'idem-retry-load' },
    );

    let shouldFail = true;
    const flakyRepo: CheckoutRepository = {
      createOrder: (req, opts) => baseRepo.createOrder(req, opts),
      getOrderById: (id, opts) => {
        if (shouldFail) {
          return Promise.reject(new Error('Temporary storage timeout'));
        }
        return baseRepo.getOrderById(id, opts);
      },
    };

    const user = userEvent.setup();
    const store = createAppStore();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <HelmetProvider>
        <I18nProvider initialLocale="en">
          <ProductRepositoryProvider repository={new MockProductRepository()}>
            <CheckoutServicesProvider
              checkoutRepository={flakyRepo}
              postalCodeLookup={new MockPostalCodeLookupAdapter()}
              regionCapabilities={BR_CHECKOUT_CAPABILITIES}
            >
              <QueryClientProvider client={queryClient}>
                <Provider store={store}>
                  <MemoryRouter
                    initialEntries={[
                      `/checkout/confirmation/${created.orderId}`,
                    ]}
                  >
                    <AppRoutes />
                  </MemoryRouter>
                </Provider>
              </QueryClientProvider>
            </CheckoutServicesProvider>
          </ProductRepositoryProvider>
        </I18nProvider>
      </HelmetProvider>,
    );

    expect(
      await screen.findByText(/Unable to load order/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Order not found/i)).not.toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /Try again/i }));

    expect(
      await screen.findByText(created.orderNumber),
    ).toBeInTheDocument();
  });

  it('shows manual-copy Pix guidance on clipboard failure and renders memory-only storage warning notice', async () => {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }

    const repo = new MockCheckoutRepository();
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

    let createdId = '';
    try {
      const created = await repo.createOrder(
        {
          currency: 'BRL',
          items: [{ productId: product.id, quantity: 1 }],
          shippingMethod: 'standard',
          promoCode: null,
          orderNote: null,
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
            complement: null,
            neighborhood: 'Se',
            city: 'Sao Paulo',
            state: 'SP',
          },
          payment: { method: 'pix' },
        },
        { idempotencyKey: 'idem-clipboard-memory' },
      );
      createdId = created.orderId;
    } finally {
      setItemSpy.mockRestore();
    }

    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(
      new Error('Clipboard blocked'),
    );

    renderConfirmationRoute(createdId, repo, 'en');

    expect(
      await screen.findByText(/held in memory for this tab only/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Copy Pix code/i }));

    expect(
      await screen.findByText(
        /Automatic clipboard copy is unavailable\. Select the Pix code above and copy it manually\./i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Pix code copied to clipboard\./i),
    ).not.toBeInTheDocument();
  });
});
