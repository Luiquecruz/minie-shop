import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { AppRoutes } from '../../App';
import { BR_CHECKOUT_CAPABILITIES } from '../../config/checkoutRegionCapabilities';
import { CheckoutServicesProvider } from '../../context/CheckoutServicesProvider';
import { ProductRepositoryProvider } from '../../context/ProductRepositoryProvider';
import { ApiError } from '../../infrastructure/http/errors';
import { MockPostalCodeLookupAdapter } from '../../infrastructure/postalCode/MockPostalCodeLookupAdapter';
import { MockCheckoutRepository } from '../../infrastructure/repositories/MockCheckoutRepository';
import { MockProductRepository } from '../../infrastructure/repositories/MockProductRepository';
import { createStorefrontQueryClient } from '../../query/queryClient';
import { createAppStore } from '../../store';
import { FIXTURE_PRODUCTS_DETAIL } from '../../test/fixtures/catalogFixture';

function renderApp(
  repository: MockProductRepository,
  initialEntries: string[] = ['/'],
) {
  const queryClient = createStorefrontQueryClient();
  const store = createAppStore();

  return {
    store,
    ...render(
      <HelmetProvider>
        <ProductRepositoryProvider repository={repository}>
          <CheckoutServicesProvider
            checkoutRepository={new MockCheckoutRepository()}
            postalCodeLookup={new MockPostalCodeLookupAdapter()}
            regionCapabilities={BR_CHECKOUT_CAPABILITIES}
          >
            <QueryClientProvider client={queryClient}>
              <Provider store={store}>
                <MemoryRouter initialEntries={initialEntries}>
                  <AppRoutes />
                </MemoryRouter>
              </Provider>
            </QueryClientProvider>
          </CheckoutServicesProvider>
        </ProductRepositoryProvider>
      </HelmetProvider>,
    ),
  };
}

describe('Catalog, PDP, Cache staleTime, Redirects, 404, Retry & Optimistic Favorites', () => {
  it('navigates Catalog -> PDP -> Back without re-fetching listProducts within staleTime', async () => {
    const repository = new MockProductRepository();
    const listSpy = vi.spyOn(repository, 'listProducts');
    const user = userEvent.setup();

    renderApp(repository, ['/']);

    const firstProduct = FIXTURE_PRODUCTS_DETAIL[0];
    expect(await screen.findByText(firstProduct.name)).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('link', { name: firstProduct.name }));
    expect(
      await screen.findByRole('heading', { name: firstProduct.name }),
    ).toBeInTheDocument();

    // Navigate back to catalog via breadcrumb link
    await user.click(screen.getByRole('link', { name: /^Catalog$/i }));
    expect(await screen.findByText(firstProduct.name)).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(1);
  });

  it('redirects legacy /product/1 route to canonical /:category/:slug PDP', async () => {
    const repository = new MockProductRepository();
    renderApp(repository, ['/product/1']);

    expect(
      await screen.findByRole('heading', {
        name: FIXTURE_PRODUCTS_DETAIL[0].name,
      }),
    ).toBeInTheDocument();
  });

  it('renders 404 NotFoundPage when API returns 404 NOT_FOUND for product slug', async () => {
    const repository = new MockProductRepository();
    renderApp(repository, ['/audio/produto-inexistente']);

    expect(
      await screen.findByRole('heading', { name: /not found/i }),
    ).toBeInTheDocument();
  });

  it('shows Try Again on error and recovers when refetched', async () => {
    const repository = new MockProductRepository();
    const listSpy = vi.spyOn(repository, 'listProducts');
    listSpy.mockRejectedValueOnce(
      new ApiError({
        status: 503,
        code: 'CHAOS_FAILURE',
        message: 'Simulated chaos failure',
        requestId: 'req-chaos-1',
      }),
    );

    const queryClient = createStorefrontQueryClient();
    queryClient.setDefaultOptions({
      queries: { retry: false },
    });
    const store = createAppStore();
    const user = userEvent.setup();

    render(
      <HelmetProvider>
        <ProductRepositoryProvider repository={repository}>
          <QueryClientProvider client={queryClient}>
            <Provider store={store}>
              <MemoryRouter initialEntries={['/']}>
                <AppRoutes />
              </MemoryRouter>
            </Provider>
          </QueryClientProvider>
        </ProductRepositoryProvider>
      </HelmetProvider>,
    );

    expect(await screen.findByText(/Simulated chaos failure/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Try Again/i }));
    expect(
      await screen.findByText(FIXTURE_PRODUCTS_DETAIL[0].name),
    ).toBeInTheDocument();
  });

  it('applies optimistic favorite update and rolls back on mutation failure', async () => {
    const repository = new MockProductRepository();
    vi.spyOn(repository, 'addFavorite').mockRejectedValueOnce(
      new ApiError({
        status: 503,
        code: 'CHAOS_FAILURE',
        message: 'Favorite chaos failure',
        requestId: 'req-fav-1',
      }),
    );

    const user = userEvent.setup();
    renderApp(repository, ['/']);

    const firstProduct = FIXTURE_PRODUCTS_DETAIL[0];
    expect(await screen.findByText(firstProduct.name)).toBeInTheDocument();

    const favButton = screen.getByRole('button', {
      name: new RegExp(`Add ${firstProduct.name} to favorites`, 'i'),
    });
    expect(favButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(favButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Favorite chaos failure/i,
    );
    expect(favButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('when PDP Add to Cart is clicked rapidly or PDP unmounts, resets and clears the toast timer; Buy Now adds, closes MiniCart, and navigates to /checkout', async () => {
    const repository = new MockProductRepository();
    const firstProduct = FIXTURE_PRODUCTS_DETAIL[0];

    const { unmount } = renderApp(repository, [
      `/${firstProduct.category.slug}/${firstProduct.slug}`,
    ]);

    expect(
      await screen.findByRole('heading', { name: firstProduct.name }),
    ).toBeInTheDocument();

    const addToCartBtn = screen.getByRole('button', { name: /^Add to Cart$/i });

    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    try {
      fireEvent.click(addToCartBtn);
      expect(
        screen.getByText(`"${firstProduct.name}" added to cart!`),
      ).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2_000);
      });
      fireEvent.click(addToCartBtn);

      // 3,500ms after first click (only 1,500ms after second click): toast must stay visible
      act(() => {
        vi.advanceTimersByTime(1_500);
      });
      expect(
        screen.getByText(`"${firstProduct.name}" added to cart!`),
      ).toBeInTheDocument();

      // 3,000ms after second click: toast dismisses cleanly
      act(() => {
        vi.advanceTimersByTime(1_500);
      });
      expect(
        screen.queryByText(`"${firstProduct.name}" added to cart!`),
      ).not.toBeInTheDocument();

      // Trigger toast again and unmount while active -> pending 3,000ms timer is cleared
      setTimeoutSpy.mockClear();
      clearTimeoutSpy.mockClear();
      fireEvent.click(addToCartBtn);
      expect(
        screen.getByText(`"${firstProduct.name}" added to cart!`),
      ).toBeInTheDocument();

      const toastTimerIndex = setTimeoutSpy.mock.calls.findLastIndex(
        ([, delay]) => delay === 3_000,
      );
      expect(toastTimerIndex).toBeGreaterThanOrEqual(0);
      const toastTimerId = setTimeoutSpy.mock.results[toastTimerIndex]?.value;

      unmount();
      expect(clearTimeoutSpy).toHaveBeenCalledWith(toastTimerId);
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
      vi.useRealTimers();
    }

    // Buy Now adds product to cart, ensures MiniCart is closed, and navigates directly to /checkout
    const user = userEvent.setup();
    const { store } = renderApp(repository, [
      `/${firstProduct.category.slug}/${firstProduct.slug}`,
    ]);
    const buyNowBtn = await screen.findByRole('button', { name: /^Buy Now$/i });
    await user.click(buyNowBtn);

    expect(
      await screen.findByRole('heading', { level: 1, name: /^Checkout$/i }),
    ).toBeInTheDocument();
    expect(store.getState().cart.isOpen).toBe(false);
    expect(store.getState().cart.items).toHaveLength(1);
  });
});
