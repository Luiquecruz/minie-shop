import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { HelmetProvider } from 'react-helmet-async';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { OrderConfirmationDTO } from '@minieshop/contracts/checkout/client';
import {
  BR_CHECKOUT_CAPABILITIES,
  type CheckoutRegionCapabilities,
} from '../../../config/checkoutRegionCapabilities';
import { CheckoutServicesProvider } from '../../../context/CheckoutServicesProvider';
import { ProductRepositoryProvider } from '../../../context/ProductRepositoryProvider';
import type { CheckoutRepository } from '../../../domain/repositories/CheckoutRepository';
import type {
  PostalCodeAddress,
  PostalCodeLookupPort,
} from '../../../domain/repositories/PostalCodeLookupPort';
import { I18nProvider } from '../../../i18n';
import { MockPostalCodeLookupAdapter } from '../../../infrastructure/postalCode/MockPostalCodeLookupAdapter';
import {
  MOCK_ORDERS_STORAGE_KEY,
  MockCheckoutRepository,
} from '../../../infrastructure/repositories/MockCheckoutRepository';
import { MockProductRepository } from '../../../infrastructure/repositories/MockProductRepository';
import RootLayout from '../../../layouts/RootLayout/RootLayout';
import { createAppStore } from '../../../store';
import { CART_ITEMS_STORAGE_KEY } from '../../../store/persistence/cartStorage';
import {
  addToCart,
  closeCart,
  updateQuantity,
} from '../../../store/slices/cartSlice';
import { setCurrency } from '../../../store/slices/currencySlice';
import { FIXTURE_PRODUCTS_DETAIL } from '../../../test/fixtures/catalogFixture';
import CheckoutPage from '../CheckoutPage';

function ConfirmationStub() {
  const { orderId } = useParams();
  return <div data-testid="confirmation-route">Confirmed: {orderId}</div>;
}

interface RenderCheckoutOptions {
  withCartItem?: boolean;
  initialQuantity?: number;
  checkoutRepository?: CheckoutRepository;
  postalCodeLookup?: PostalCodeLookupPort;
  productRepository?: MockProductRepository;
  regionCapabilities?: CheckoutRegionCapabilities;
  initialLocale?: 'en' | 'pt-BR';
}

function renderCheckout(options: RenderCheckoutOptions = {}) {
  const {
    withCartItem = true,
    initialQuantity = 1,
    checkoutRepository = new MockCheckoutRepository(),
    postalCodeLookup = new MockPostalCodeLookupAdapter(),
    productRepository = new MockProductRepository(),
    regionCapabilities = BR_CHECKOUT_CAPABILITIES,
    initialLocale = 'en',
  } = options;

  const store = createAppStore();
  if (withCartItem) {
    const product = FIXTURE_PRODUCTS_DETAIL[0];
    if (!product) {
      throw new Error('Missing fixture product');
    }
    store.dispatch(addToCart({ product, quantity: initialQuantity }));
    store.dispatch(closeCart());
  }

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const rendered = render(
    <HelmetProvider>
      <I18nProvider initialLocale={initialLocale}>
        <ProductRepositoryProvider repository={productRepository}>
          <CheckoutServicesProvider
            checkoutRepository={checkoutRepository}
            postalCodeLookup={postalCodeLookup}
            regionCapabilities={regionCapabilities}
          >
            <QueryClientProvider client={queryClient}>
              <Provider store={store}>
                <MemoryRouter initialEntries={['/checkout']}>
                  <Routes>
                    <Route element={<RootLayout />}>
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route
                        path="/checkout/confirmation/:orderId"
                        element={<ConfirmationStub />}
                      />
                      <Route path="/cart" element={<div>Cart Route</div>} />
                      <Route path="/" element={<div>Catalog Route</div>} />
                    </Route>
                  </Routes>
                </MemoryRouter>
              </Provider>
            </QueryClientProvider>
          </CheckoutServicesProvider>
        </ProductRepositoryProvider>
      </I18nProvider>
    </HelmetProvider>,
  );

  return {
    ...rendered,
    store,
    queryClient,
    checkoutRepository,
    postalCodeLookup,
  };
}

async function fillValidCustomerAndAddress(
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.type(screen.getByLabelText(/Full name/i), 'Ada Lovelace');
  await user.type(screen.getByLabelText(/Email/i), 'ada@example.com');
  await user.type(screen.getByLabelText(/Phone/i), '11999998888');
  await user.type(screen.getByLabelText(/CPF/i), '52998224725');
  await user.type(screen.getByLabelText(/Postal code/i), '01001000');
  await waitFor(() => {
    expect(screen.getByLabelText(/Street/i)).toHaveValue('Praca da Se');
  });
  await user.type(screen.getByLabelText(/^Number/i), '100');
}

describe('CheckoutPage (Slice 3)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('renders an accessible empty-cart guard with recovery links and 0 vitest-axe violations inside RootLayout', async () => {
    const { container } = renderCheckout({ withCartItem: false });

    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(
      screen.getByRole('heading', { name: /Your cart is empty/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Explore Catalog/i }),
    ).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /View Cart/i })).toHaveAttribute(
      'href',
      '/cart',
    );

    await waitFor(() => {
      expect(document.title).toBe('Checkout | Minie Shop');
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('renders simulation notice, 3 sections, mobile summary disclosure, and passes vitest-axe in Pix and Credit Card modes', async () => {
    const user = userEvent.setup();
    const { container } = renderCheckout();

    expect(
      screen.getByText(/Simulated checkout environment/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '1. Identification' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '2. Delivery' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '3. Payment' }),
    ).toBeInTheDocument();

    const mobileToggle = screen.getByRole('button', {
      name: /Order summary \(1 items\)/i,
    });
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(mobileToggle);
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'true');

    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByLabelText(/Credit Card/i));
    expect(screen.getByLabelText(/Card number/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('applies reward-early punish-late blur/change validation, focuses Error Summary on invalid submit, jumps to fields, and translates EN <-> PT-BR', async () => {
    const user = userEvent.setup();
    const { container } = renderCheckout();

    const fullNameInput = screen.getByLabelText(/Full name/i);
    await user.type(fullNameInput, 'A');
    // No premature error while typing before blur
    expect(
      screen.queryByText(/Full name must be at least 2 characters/i),
    ).not.toBeInTheDocument();

    // Punish late on blur + polite status announcement
    await user.tab();
    expect(
      document.getElementById('checkout-full-name-error'),
    ).toHaveTextContent(/Full name must be at least 2 characters/i);
    expect(
      screen
        .getAllByRole('status')
        .some((el) =>
          /Full name must be at least 2 characters/i.test(el.textContent ?? ''),
        ),
    ).toBe(true);

    // Reward early: typing valid character clears error immediately
    await user.type(fullNameInput, 'da');
    expect(
      document.getElementById('checkout-full-name-error'),
    ).not.toBeInTheDocument();

    // Clear fullName and submit invalid form -> Error Summary receives focus
    await user.clear(fullNameInput);
    await user.click(screen.getByRole('button', { name: /Place order/i }));

    const alertSummary = await screen.findByRole('alert');
    expect(alertSummary).toHaveTextContent(/Please review/i);
    await waitFor(() => {
      expect(alertSummary.parentElement).toHaveFocus();
    });

    // Clicking an error item moves focus directly to the target input
    const fullNameJumpBtn = screen.getByRole('button', {
      name: /Full name:/i,
    });
    await user.click(fullNameJumpBtn);
    expect(fullNameInput).toHaveFocus();

    // Live EN <-> PT-BR switch updates error copy immediately
    await user.selectOptions(
      screen.getByRole('combobox', { name: /Select interface language/i }),
      'pt-BR',
    );
    expect(
      screen.getAllByText(/Informe seu nome completo\./i).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText(/Revise \d+ campo\(s\) antes de enviar:/i),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('auto-fills address from CEP, protects shopper-edited fields in-flight, and falls back silently on failure', async () => {
    const user = userEvent.setup();
    let resolveLookup: (value: PostalCodeAddress | null) => void = () => {};
    const slowLookup: PostalCodeLookupPort = {
      lookup: vi.fn(
        () =>
          new Promise<PostalCodeAddress | null>((resolve) => {
            resolveLookup = resolve;
          }),
      ),
    };

    const { unmount } = renderCheckout({ postalCodeLookup: slowLookup });

    const postalInputBefore = screen.getByLabelText(/Postal code/i);
    await user.type(postalInputBefore, '01001000');

    // Keep endAdornment wrapper mounted so <input> node and focus never interrupt during lookup
    expect(screen.getByLabelText(/Postal code/i)).toBe(postalInputBefore);
    expect(document.activeElement).toBe(postalInputBefore);

    // While lookup is in flight, shopper manually enters Street
    const streetInput = screen.getByLabelText(/Street/i);
    await user.type(streetInput, 'Av. Paulista');

    await act(async () => {
      resolveLookup({
        postalCode: '01001000',
        street: 'Praca da Se',
        neighborhood: 'Se',
        city: 'Sao Paulo',
        state: 'SP',
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/City/i)).toHaveValue('Sao Paulo');
    });
    expect(screen.getByLabelText(/Postal code/i)).toBe(postalInputBefore);
    // Shopper-edited street must NOT be overwritten, while unedited fields populate
    expect(streetInput).toHaveValue('Av. Paulista');
    expect(screen.getByLabelText(/Neighborhood/i)).toHaveValue('Se');
    expect(screen.getByLabelText(/State/i)).toHaveValue('SP');
    expect(
      screen.getByText(/Address fields updated from postal code\./i),
    ).toBeInTheDocument();

    unmount();

    // Failing lookup resolves cleanly and falls back silently with no blocking error alert
    let resolveFailLookup: (value: PostalCodeAddress | null) => void = () => {};
    const failingLookup: PostalCodeLookupPort = {
      lookup: vi.fn(
        () =>
          new Promise<PostalCodeAddress | null>((resolve) => {
            resolveFailLookup = resolve;
          }),
      ),
    };
    const { container } = renderCheckout({ postalCodeLookup: failingLookup });
    await user.type(screen.getByLabelText(/Postal code/i), '99999999');
    await waitFor(() => {
      expect(failingLookup.lookup).toHaveBeenCalledWith(
        '99999999',
        expect.anything(),
      );
    });
    await act(async () => {
      resolveFailLookup(null);
    });
    await waitFor(() => {
      expect(
        screen.queryByText(/Looking up postal code/i),
      ).not.toBeInTheDocument();
    });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('displays live card brand detection, 1x-12x installment interest in summary, and handles decline-to-Pix recovery without losing inputs', async () => {
    const user = userEvent.setup();
    const { queryClient } = renderCheckout();

    await fillValidCustomerAndAddress(user);

    await user.click(screen.getByLabelText(/Credit Card/i));
    const cardInput = screen.getByLabelText(/Card number/i);
    // Luhn-valid Visa card ending in 0002 -> deterministic decline
    await user.type(cardInput, '4000000000000002');
    expect(screen.getByText(/Detected brand: visa/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Cardholder name/i), 'ADA LOVELACE');
    await user.type(screen.getByLabelText(/Expiration/i), '1230');
    await user.type(screen.getByLabelText(/Security code/i), '123');
    await user.selectOptions(screen.getByLabelText(/Installments/i), '6');

    expect(screen.getByText(/Installment interest/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Place order/i }));

    // Decline banner appears with 1-click Switch to Pix
    const switchBtn = await screen.findByRole('button', {
      name: /Switch to Pix/i,
    });
    expect(screen.getByText(/Card payment was declined/i)).toBeInTheDocument();

    await user.click(switchBtn);

    // 100% of entered customer and delivery inputs are preserved
    expect(screen.getByLabelText(/Full name/i)).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText(/Street/i)).toHaveValue('Praca da Se');
    expect(screen.getByLabelText(/Number/i)).toHaveValue('100');

    // Submit Pix order -> succeeds, clears PAN/CVV/raw CPF from caches, and navigates
    await user.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      expect(screen.getByTestId('confirmation-route')).toBeInTheDocument();
    });

    const cachedVars = JSON.stringify(
      queryClient
        .getMutationCache()
        .getAll()
        .map((m) => m.state.variables),
    );
    expect(cachedVars).not.toContain('52998224725');
    expect(cachedVars).not.toContain('4000000000000002');

    const storedOrders = window.sessionStorage.getItem(MOCK_ORDERS_STORAGE_KEY) ?? '';
    expect(storedOrders).toContain('***.***.***-25');
    expect(storedOrders).not.toContain('52998224725');
  });

  it('blocks submission on currency quote error and recovers on retry', async () => {
    const user = userEvent.setup();
    const productRepository = new MockProductRepository();
    const originalQuotePricing =
      productRepository.quotePricing.bind(productRepository);
    let failNextUsdQuote = true;
    const quoteSpy = vi
      .spyOn(productRepository, 'quotePricing')
      .mockImplementation(async (request, signal) => {
        if (request.currency === 'USD' && failNextUsdQuote) {
          failNextUsdQuote = false;
          throw new Error('Quote timeout');
        }
        return originalQuotePricing(request, signal);
      });

    const { store } = renderCheckout({ productRepository });

    await act(async () => {
      store.dispatch(setCurrency('USD'));
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Place order/i }),
      ).toBeDisabled();
    });
    expect(
      screen.getByRole('button', { name: /Retry/i }),
    ).toBeInTheDocument();

    quoteSpy.mockRestore();
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Place order/i }),
      ).toBeEnabled();
    });
  });

  it('reconciles multi-step in-tab (2 -> 1 -> 2 -> 1) and cross-tab mid-flight cart mutations without modifying cartSlice', async () => {
    const user = userEvent.setup();
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    const productB = FIXTURE_PRODUCTS_DETAIL[1];
    if (!productA || !productB) {
      throw new Error('Missing fixture products');
    }

    let resolveCreateOrder: (order: OrderConfirmationDTO) => void = () => {};
    const backingRepo = new MockCheckoutRepository();
    const deferredRepo: CheckoutRepository = {
      getOrderById: (id, opts) => backingRepo.getOrderById(id, opts),
      createOrder: (req, opts) =>
        new Promise<OrderConfirmationDTO>((resolve) => {
          void backingRepo.createOrder(req, opts).then((created) => {
            resolveCreateOrder = () => resolve(created);
          });
        }),
    };

    const { store } = renderCheckout({
      initialQuantity: 2,
      checkoutRepository: deferredRepo,
    });

    await fillValidCustomerAndAddress(user);
    await user.click(screen.getByRole('button', { name: /Place order/i }));

    // Mid-flight multi-step mutation: 2 -> 1 -> 2 -> 1, plus cross-tab addition of productB
    await act(async () => {
      store.dispatch(updateQuantity({ id: productA.id, quantity: 1 }));
    });
    await act(async () => {
      store.dispatch(updateQuantity({ id: productA.id, quantity: 2 }));
    });
    await act(async () => {
      store.dispatch(updateQuantity({ id: productA.id, quantity: 1 }));
    });

    const crossTabEnvelope = {
      version: 2,
      items: [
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
          quantity: 1,
        },
      ],
    };
    window.localStorage.setItem(
      CART_ITEMS_STORAGE_KEY,
      JSON.stringify(crossTabEnvelope),
    );
    await act(async () => {
      fireEvent(
        window,
        new StorageEvent('storage', {
          key: CART_ITEMS_STORAGE_KEY,
          newValue: JSON.stringify(crossTabEnvelope),
        }),
      );
    });

    await act(async () => {
      resolveCreateOrder({} as OrderConfirmationDTO);
    });

    await waitFor(() => {
      expect(screen.getByTestId('confirmation-route')).toBeInTheDocument();
    });

    // productA remainingSubmittedQty became 0 (2 -> 1 -> 2 -> 1), so 1 unit stays;
    // cross-tab productB is also preserved!
    const finalItems = store.getState().cart.items;
    expect(finalItems).toHaveLength(2);
    expect(finalItems.find((i) => i.id === productA.id)?.quantity).toBe(1);
    expect(finalItems.find((i) => i.id === productB.id)?.quantity).toBe(1);
  });

  it('clears prior auto-filled fields when CEP changes, preserves manual edits, and disables submit while lookup is fetching', async () => {
    const user = userEvent.setup();
    let resolveSecondLookup: ((address: PostalCodeAddress) => void) | null =
      null;

    const customLookup: PostalCodeLookupPort = {
      lookup: vi.fn((cep: string) => {
        if (cep === '01001000') {
          return Promise.resolve({
            postalCode: '01001000',
            street: 'Praca da Se',
            neighborhood: 'Se',
            city: 'Sao Paulo',
            state: 'SP',
          });
        }
        return new Promise<PostalCodeAddress>((resolve) => {
          resolveSecondLookup = resolve;
        });
      }),
    };

    renderCheckout({ postalCodeLookup: customLookup });

    await fillValidCustomerAndAddress(user);

    // Shopper manually overrides City before entering a new CEP.
    const cityInput = screen.getByLabelText(/City/i);
    await user.clear(cityInput);
    await user.type(cityInput, 'Campinas');

    const postalInput = screen.getByLabelText(/Postal code/i);
    await user.clear(postalInput);
    await user.type(postalInput, '20040020');

    await waitFor(() => {
      expect(resolveSecondLookup).not.toBeNull();
    });

    // Previous auto-filled fields cleared, manually edited City preserved, submit blocked during lookup.
    expect(screen.getByLabelText(/Street/i)).toHaveValue('');
    expect(screen.getByLabelText(/Neighborhood/i)).toHaveValue('');
    expect(screen.getByLabelText(/City/i)).toHaveValue('Campinas');
    expect(
      screen.getByRole('button', { name: /Place order/i }),
    ).toBeDisabled();

    await act(async () => {
      resolveSecondLookup?.({
        postalCode: '20040020',
        street: 'Av. Rio Branco',
        neighborhood: 'Centro',
        city: 'Rio de Janeiro',
        state: 'RJ',
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/Street/i)).toHaveValue('Av. Rio Branco');
    });
    expect(screen.getByLabelText(/City/i)).toHaveValue('Campinas');
    expect(
      screen.getByRole('button', { name: /Place order/i }),
    ).toBeEnabled();
  });

  it('keeps navigation non-blocking when Web Locks rejects once and finishes queued cart cleanup', async () => {
    const user = userEvent.setup();
    const originalLocks = navigator.locks;
    const lockRequest = vi
      .fn()
      .mockRejectedValueOnce(new Error('Transient lock backend error'))
      .mockImplementation(
        async (_name: string, _optsOrCb: unknown, maybeCb?: () => Promise<void>) => {
          const cb = typeof _optsOrCb === 'function' ? _optsOrCb : maybeCb;
          return cb?.();
        },
      );
    Object.defineProperty(navigator, 'locks', {
      value: { request: lockRequest },
      configurable: true,
    });

    try {
      const { store } = renderCheckout();
      await fillValidCustomerAndAddress(user);
      await user.click(screen.getByRole('button', { name: /Place order/i }));

      await waitFor(() => {
        expect(screen.getByTestId('confirmation-route')).toBeInTheDocument();
      });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      await waitFor(() => {
        expect(store.getState().cart.items).toEqual([]);
      });
    } finally {
      Object.defineProperty(navigator, 'locks', {
        value: originalLocks,
        configurable: true,
      });
    }
  });

  it('respects regionCapabilities by hiding Switch to Pix when pix is disabled and disabling submit when CPF is unsupported', async () => {
    const user = userEvent.setup();
    const cardOnlyCapabilities: CheckoutRegionCapabilities = {
      ...BR_CHECKOUT_CAPABILITIES,
      enabledPaymentMethods: ['credit_card'],
    };

    const { unmount } = renderCheckout({
      regionCapabilities: cardOnlyCapabilities,
    });

    await fillValidCustomerAndAddress(user);
    await user.type(screen.getByLabelText(/Card number/i), '4000000000000002');
    await user.type(screen.getByLabelText(/Cardholder name/i), 'ADA LOVELACE');
    await user.type(screen.getByLabelText(/Expiration/i), '1230');
    await user.type(screen.getByLabelText(/Security code/i), '123');

    await user.click(screen.getByRole('button', { name: /Place order/i }));

    const declineAlert = await screen.findByRole('alert');
    expect(declineAlert).toHaveTextContent(/Card payment was declined/i);
    const declineFocusContainer = declineAlert.closest('[tabindex="-1"]');
    expect(declineFocusContainer).not.toBeNull();
    expect(declineFocusContainer).toHaveFocus();
    expect(
      screen.queryByRole('button', { name: /Switch to Pix/i }),
    ).not.toBeInTheDocument();

    unmount();

    const noCpfCapabilities: CheckoutRegionCapabilities = {
      ...BR_CHECKOUT_CAPABILITIES,
      supportedDocumentTypes: [],
    };
    const { unmount: unmountNoCpf } = renderCheckout({
      regionCapabilities: noCpfCapabilities,
    });
    expect(
      screen.getByRole('button', { name: /Place order/i }),
    ).toBeDisabled();
    unmountNoCpf();

    // Empty enabledPaymentMethods disables submit cleanly without falling back to Pix
    const noPaymentCapabilities: CheckoutRegionCapabilities = {
      ...BR_CHECKOUT_CAPABILITIES,
      enabledPaymentMethods: [],
    };
    const { unmount: unmountNoPay } = renderCheckout({
      regionCapabilities: noPaymentCapabilities,
    });
    expect(
      screen.getByRole('button', { name: /Place order/i }),
    ).toBeDisabled();
    unmountNoPay();

    // Stale CEP mismatch (returned postalCode differs from current input) never overwrites fields
    let resolveMismatchedLookup: (value: PostalCodeAddress | null) => void =
      () => {};
    const mismatchedCepLookup: PostalCodeLookupPort = {
      lookup: vi.fn(
        () =>
          new Promise<PostalCodeAddress | null>((resolve) => {
            resolveMismatchedLookup = resolve;
          }),
      ),
    };
    renderCheckout({ postalCodeLookup: mismatchedCepLookup });
    await user.type(screen.getByLabelText(/Postal code/i), '01001000');
    await waitFor(() => {
      expect(mismatchedCepLookup.lookup).toHaveBeenCalledWith(
        '01001000',
        expect.anything(),
      );
    });
    await act(async () => {
      resolveMismatchedLookup({
        postalCode: '99999999',
        street: 'Stale Street',
        neighborhood: 'Stale Neighborhood',
        city: 'Stale City',
        state: 'RJ',
      });
    });
    await waitFor(() => {
      expect(
        screen.queryByText(/Looking up postal code/i),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Street/i)).toHaveValue('');
    expect(screen.getByLabelText(/City/i)).toHaveValue('');
  });

  it('blocks submit during same-currency quote refresh and unblocks manual checkout when address fields are completed over a slow CEP lookup', async () => {
    const user = userEvent.setup();
    const productRepo = new MockProductRepository();
    const originalQuote = productRepo.quotePricing.bind(productRepo);

    let resolveQuote: (() => void) | null = null;
    vi.spyOn(productRepo, 'quotePricing').mockImplementation(
      (req, signal) =>
        new Promise((resolve, reject) => {
          resolveQuote = () => {
            void originalQuote(req, signal).then(resolve, reject);
          };
        }),
    );

    const stalledLookup: PostalCodeLookupPort = {
      lookup: vi.fn(() => new Promise<never>(() => {})),
    };

    renderCheckout({
      productRepository: productRepo,
      postalCodeLookup: stalledLookup,
    });

    await waitFor(() => {
      expect(resolveQuote).not.toBeNull();
    });

    // While same-currency BRL quote is in-flight (`isQuoting`), submit must stay disabled
    expect(
      screen.getByRole('button', { name: /Place order/i }),
    ).toBeDisabled();

    await act(async () => {
      resolveQuote?.();
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Place order/i }),
      ).toBeEnabled();
    });

    // Fill identification and enter a CEP whose lookup hangs indefinitely;
    // completing all required address fields manually allows checkout without waiting.
    await user.type(screen.getByLabelText(/Full name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/Email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/Phone/i), '11999998888');
    await user.type(screen.getByLabelText(/CPF/i), '52998224725');
    await user.type(screen.getByLabelText(/Postal code/i), '01001000');

    expect(
      screen.getByRole('button', { name: /Place order/i }),
    ).toBeDisabled();

    await user.type(screen.getByLabelText(/Street/i), 'Rua Manual');
    await user.type(screen.getByLabelText(/^Number/i), '42');
    await user.type(screen.getByLabelText(/Neighborhood/i), 'Centro');
    await user.type(screen.getByLabelText(/City/i), 'Sao Paulo');
    await user.selectOptions(screen.getByLabelText(/State/i), 'SP');

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Place order/i }),
      ).toBeEnabled();
    });

    await user.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      expect(screen.getByTestId('confirmation-route')).toBeInTheDocument();
    });
  });

  it('hides stale-currency prices across delivery, summary, and installments during currency mismatch and restores on quote arrival', async () => {
    const user = userEvent.setup();
    const productRepo = new MockProductRepository();
    const originalQuote = productRepo.quotePricing.bind(productRepo);

    let resolveUsdQuote: (() => void) | null = null;
    vi.spyOn(productRepo, 'quotePricing').mockImplementation((req, signal) => {
      if (req.currency === 'USD') {
        return new Promise((resolve, reject) => {
          resolveUsdQuote = () => {
            void originalQuote(req, signal).then(resolve, reject);
          };
        });
      }
      return originalQuote(req, signal);
    });

    const { store } = renderCheckout({ productRepository: productRepo });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Place order/i })).toBeEnabled();
    });

    await user.click(screen.getByLabelText(/Credit Card/i));
    await act(async () => {
      store.dispatch(setCurrency('USD'));
    });

    await waitFor(() => {
      expect(resolveUsdQuote).not.toBeNull();
    });

    // While USD quote is loading / mismatched, no stale R$ figures render inside checkout main landmark
    expect(
      within(screen.getByRole('main')).queryByText(/R\$\s*\d/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Place order$/i }),
    ).toBeDisabled();

    await act(async () => {
      resolveUsdQuote?.();
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Place order · \$/i }),
      ).toBeEnabled();
    });
  });

  it('preserves cart and idempotencyKey on ContractViolationError and prevents route hijack if unmounted during reconciliation', async () => {
    const user = userEvent.setup();
    const capturedKeys: string[] = [];
    const driftedRepo: CheckoutRepository = {
      createOrder: vi.fn((_req, opts) => {
        capturedKeys.push(opts.idempotencyKey);
        return Promise.resolve({ invalidOrderPayload: true } as unknown as OrderConfirmationDTO);
      }),
      getOrderById: vi.fn().mockResolvedValue(null),
    };

    const { store, unmount } = renderCheckout({ checkoutRepository: driftedRepo });
    await fillValidCustomerAndAddress(user);

    await user.click(screen.getByRole('button', { name: /Place order/i }));
    await waitFor(() => {
      expect(capturedKeys).toHaveLength(1);
    });
    // ContractViolationError must surface before reconciliation (cart untouched) and keep idempotencyKey
    expect(store.getState().cart.items).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Place order/i }));
    await waitFor(() => {
      expect(capturedKeys).toHaveLength(2);
    });
    expect(capturedKeys[1]).toBe(capturedKeys[0]);
    unmount();

    // Unmounting CheckoutPage while reconcileAfterSuccess awaits a lock must finish reconciliation
    // without hijacking the user's new route via navigate(...)
    const originalLocks = navigator.locks;
    let holdNextLock = false;
    let lockEntered = false;
    let releaseLock: () => void = () => {};
    Object.defineProperty(navigator, 'locks', {
      value: {
        request: vi.fn(
          async (_name: string, _optsOrCb: unknown, maybeCb?: () => Promise<void>) => {
            const cb = typeof _optsOrCb === 'function' ? _optsOrCb : maybeCb;
            if (holdNextLock) {
              await new Promise<void>((resolve) => {
                releaseLock = resolve;
                lockEntered = true;
              });
            }
            return cb?.();
          },
        ),
      },
      configurable: true,
    });

    try {
      const { store: store2 } = renderCheckout();
      await fillValidCustomerAndAddress(user);
      holdNextLock = true;
      await user.click(screen.getByRole('button', { name: /Place order/i }));

      await waitFor(() => {
        expect(lockEntered).toBe(true);
      });

      // Shopper navigates to /cart via Edit cart link before reconciliation lock finishes
      const editCartLinks = screen.getAllByRole('link', { name: /Edit cart/i });
      const editCartLink = editCartLinks[0];
      if (!editCartLink) {
        throw new Error('Missing Edit cart link');
      }
      await user.click(editCartLink);
      expect(await screen.findByText('Cart Route')).toBeInTheDocument();

      await act(async () => {
        holdNextLock = false;
        releaseLock();
      });

      await waitFor(() => {
        expect(store2.getState().cart.items).toEqual([]);
      });
      // Still on /cart (not hijacked to confirmation)
      expect(screen.getByText('Cart Route')).toBeInTheDocument();
      expect(screen.queryByTestId('confirmation-route')).not.toBeInTheDocument();
    } finally {
      holdNextLock = false;
      releaseLock();
      Object.defineProperty(navigator, 'locks', {
        value: originalLocks,
        configurable: true,
      });
    }
  });
});
