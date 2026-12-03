# Components, Layouts & Pages Inventory (Incremental)

Tracks all layout shells, route pages, and domain components under `apps/storefront/src/`, as well as standalone Design System primitives under `packages/ui/src/primitives/` (`@luiquecruz/ui`). Every UI unit is styled exclusively with **Tailwind CSS v4** semantic utilities backed by `@luiquecruz/ui/styles.css` and composed via `cn()`.

---

## Design System Core Primitives (`@luiquecruz/ui` — Server-Safe, Phase 8 Slice 3)

| Primitive | Subpath Export | RSC Boundary | Notes |
| :--- | :--- | :--- | :--- |
| `Alert` | `@luiquecruz/ui/alert` | Server-safe | Semantic status banner (`info`, `success`, `warning`, `danger`), `role="alert"` / `role="status"`, inline SVG icons, optional `onDismiss` & `action` slot |
| `Badge` | `@luiquecruz/ui/badge` | Server-safe | Pill tones (`brand`, `neutral`, `success`, `warning`, `danger`, `info`) and sizes (`sm`, `md`) with WCAG 2.1 AA light/dark contrast tokens |
| `Button` | `@luiquecruz/ui/button` | Server-safe | Variants (`primary`, `secondary`, `ghost`, `danger`), sizes (`sm`, `md`, `lg`), `loading` spinner (`aria-busy`), default `type="button"`, and explicit `render` prop polymorphism |
| `Card` (`Root`, `Header`, `Body`, `Footer`) | `@luiquecruz/ui/card` | Server-safe | RSC-safe Compound Component via named exports (`CardRoot`, `CardHeader`, `CardBody`, `CardFooter`) and ESM namespace aliases (`import * as Card from '@luiquecruz/ui/card'`) |
| `Container` | `@luiquecruz/ui/container` | Server-safe | Canonical `1280px` (`max-w-storefront`) centered layout boundary with responsive horizontal padding |
| `Field` & `Input` | `@luiquecruz/ui/input` | Server-safe | `Field` wires `<label htmlFor>`, `aria-describedby`, `aria-invalid`, and optional `errorLiveMode` (`'alert' \| 'none'`) via `React.useId()`; `Input` forwards React 19 `ref` and styles native `<input>` with adornments, `:focus-visible` outline, and `:user-invalid` |
| `IconButton` | `@luiquecruz/ui/icon-button` | Server-safe | Square icon-only button enforcing a required `aria-label` prop at compile time (`min-h-8 min-w-8` minimum target size) |
| `Select` | `@luiquecruz/ui/select` | Server-safe | Styled native `<select>` forwarding React 19 `ref` and using `appearance-none` plus a decorative inline chevron SVG |
| `Skeleton` | `@luiquecruz/ui/skeleton` | Server-safe | Theme-adaptive `.skeleton-shimmer` (`rectangular`, `text`, `circle`) respecting `prefers-reduced-motion` |
| `Spinner` | `@luiquecruz/ui/spinner` | Server-safe | Accessible inline SVG spinner (`role="status"` + `sr-only` label, or `decorative` inside loading buttons) respecting `motion-reduce` |
| `VisuallyHidden` | `@luiquecruz/ui/visually-hidden` | Server-safe | Tailwind `sr-only` wrapper with optional `focusable` (`focus-within:not-sr-only`) mode |

### Interactive APG Primitives (`@luiquecruz/ui` — Per-Module `"use client"`, Phase 8 Slice 4)

| Primitive | Subpath Export | RSC Boundary | Notes |
| :--- | :--- | :--- | :--- |
| `Dialog` (`Root`, `Header`, `Title`, `Description`, `Body`, `Footer`, `Close`) | `@luiquecruz/ui/dialog` | `"use client"` | Native `<dialog>.showModal()` centered modal with pure-CSS backdrop scroll containment (`overscroll-behavior: contain`), drag-safe outside pointer dismiss, `Escape`, focus restoration, and non-landmark header/footer |
| `Drawer` (`Root`, `Header`, `Title`, `Body`, `Footer`, `Close`) | `@luiquecruz/ui/drawer` | `"use client"` | Native `<dialog>.showModal()` right/left slide-over panel with Top Layer backdrop, pure-CSS scroll containment, drag-safe backdrop dismiss, `motion-reduce:animate-none`, and trigger focus restoration |
| `Tabs` (`Root`, `List`, `Trigger`, `Panel`) | `@luiquecruz/ui/tabs` | `"use client"` | WAI-ARIA APG tabs with roving `tabIndex`, `ArrowLeft`/`ArrowRight`/`Home`/`End` skipping disabled tabs, `automatic` & `manual` activation modes, and deterministic `aria-controls`/`aria-labelledby` wiring |
| `Dropdown` | `@luiquecruz/ui/dropdown` | `"use client"` | Generic WAI-ARIA APG listbox button (`Dropdown<T>`) with `Arrow*`/`Home`/`End`/typeahead/disabled skipping, WCAG 2.5.3 label-in-name trigger aria-label, outside pointer dismiss, and trigger focus restoration |
| `Combobox` (`Root`, `Input`, `Listbox`, `Option`, `Empty`, `Status`, `useCombobox`) | `@luiquecruz/ui/combobox` | `"use client"` | Promotes `useCombobox` (`ADR-0020`) + styled APG compound primitives with IME `isComposing` guard, `aria-activedescendant`, `aria-live` status region, and outside pointer/blur dismissal |
| `Carousel` (`Root`, `Header`, `Title`, `Controls`, `Track`, `Slide`) | `@luiquecruz/ui/carousel` | `"use client"` | Accessible `section` (`aria-roledescription="carousel"`), `scroll-snap-type: x mandatory`, `overscroll-behavior-x: contain`, `touch-manipulation`, boundary Prev/Next disabling with focus redirection, and horizontal focus-into-view |

---

## Storefront Summary Table

| Category | Name | Path | Phase |
| :--- | :--- | :--- | :--- |
| **Layout** | `RootLayout` | `apps/storefront/src/layouts/RootLayout/RootLayout.tsx` | Phases 2, 5 & Pre-DS |
| **Page** | `ProductListingPage` | `apps/storefront/src/pages/ProductListingPage/ProductListingPage.tsx` | Phases 3, 6 & Pre-DS |
| **Page** | `ProductDetailPage` | `apps/storefront/src/pages/ProductDetailPage/ProductDetailPage.tsx` | Phases 4, 6, 7 & Pre-DS |
| **Page** | `SearchResultsPage` | `apps/storefront/src/pages/SearchResultsPage/SearchResultsPage.tsx` | Phase 7 (`S08.3`, lazy) & Pre-DS |
| **Page** | `CartPage` | `apps/storefront/src/pages/CartPage/CartPage.tsx` | Phases 6, 7 & Pre-DS |
| **Page** | `CheckoutPage` | `apps/storefront/src/pages/CheckoutPage/CheckoutPage.tsx` | Phase 9 (`SDD-0008`, lazy) |
| **Page** | `OrderConfirmationPage` | `apps/storefront/src/pages/OrderConfirmationPage/OrderConfirmationPage.tsx` | Phase 9 (`SDD-0008`, lazy) |
| **Page** | `NotFoundPage` | `apps/storefront/src/pages/NotFoundPage/NotFoundPage.tsx` | Phase 6 & Pre-DS |
| **Component** | `ApiDebugFab` | `apps/storefront/src/components/ApiDebugFab/ApiDebugFab.tsx` | Phase 6 (DEV-only, lazy) & Pre-DS |
| **Component** | `AttributeIcon` | `apps/storefront/src/components/AttributeIcon/AttributeIcon.tsx` | Phase 6 |
| **Component** | `CartCrossSellSection` | `apps/storefront/src/pages/CartPage/components/CartCrossSellSection.tsx` | Phase 7 (`R05.3`) & Pre-DS |
| **Component** | `CatalogFilters` | `apps/storefront/src/components/CatalogFilters/CatalogFilters.tsx` | Phase 6 & Phase 8 (`Button`, `Input`, `Badge`) |
| **Component** | `ErrorBoundary` | `apps/storefront/src/components/ErrorBoundary/ErrorBoundary.tsx` | Pre-DS & Phase 8 (`Card`, `Button`) |
| **Component** | `MiniCart` | `apps/storefront/src/components/MiniCart/MiniCart.tsx` | Phases 5–6 & Phase 8 (`@luiquecruz/ui/drawer`) |
| **Component** | `Navbar` | `apps/storefront/src/components/Navbar/Navbar.tsx` | Phases 3–7 & Phase 8 (`Container`, `Badge`, `IconButton`, `Select`, `Button`) |
| **Component** | `PdpRecommendationsSection` | `apps/storefront/src/pages/ProductDetailPage/components/PdpRecommendationsSection.tsx` | Phase 7 (`R05.2`) & Pre-DS |
| **Component** | `PriceBox` | `apps/storefront/src/components/PriceBox/PriceBox.tsx` | Phases 3, 6 & Pre-DS |
| **Component** | `ProductCard` | `apps/storefront/src/components/ProductCard/ProductCard.tsx` | Phases 3–7 & Phase 8 (`Badge`, `IconButton`, `Button`) |
| **Component** | `ProductImage` | `apps/storefront/src/components/ProductImage/ProductImage.tsx` | Phase 6 & Pre-DS |
| **Component** | `RecommendationCarousel` | `apps/storefront/src/components/RecommendationCarousel/RecommendationCarousel.tsx` | Phase 7 (`R05.4`) & Phase 8 (`@luiquecruz/ui/carousel`, `Skeleton`, `Alert`) |
| **Component** | `SearchBar` | `apps/storefront/src/components/SearchBar/SearchBar.tsx` | Phase 7 (`S08.2`) & Phase 8 (`@luiquecruz/ui/combobox`, `Spinner`, `IconButton`) |

---

## Layouts

### `RootLayout` (`apps/storefront/src/layouts/RootLayout/RootLayout.tsx`)
- **Purpose:** Canonical React Router Layout Route shell wrapping all storefront routes.
- **Renders:** Accessible Skip Link (`#main-content`), `<Navbar />`, the **single `<main id="main-content">` landmark** wrapping `<Outlet />`, `<footer>`, `<MiniCart />`, and DEV-only lazy `<ApiDebugFab />`.

---

## Pages

### `ProductListingPage` (`apps/storefront/src/pages/ProductListingPage/ProductListingPage.tsx`)
- **Route:** `/`
- **Dependencies:** `useSearchParams`, `Helmet`, `useCartActions`, `useFavoritesQuery`, `useCategoriesQuery`, `useFacetsQuery`, `useProductsQuery`, `CatalogFilters`, `ProductCard`, `@luiquecruz/ui/dropdown` (`Dropdown<ProductSort>`), `catalogUrlParams`.
- **Behavior:** Syncs catalog filters and sort in URL params via Zod; runs cursor pagination (`useInfiniteQuery`, `PAGE_SIZE = 12`) with `keepPreviousData`; announces updates via `sr-only` `role="status"` live region; displays retryable error state, skeleton cards, empty filter reset, and dismissible favorite error toast.

### `ProductDetailPage` (`apps/storefront/src/pages/ProductDetailPage/ProductDetailPage.tsx`)
- **Route:** `/:category/:slug` (canonicalizes mismatched `:category` segments via `<Navigate replace />`)
- **Dependencies:** `useParams`, `Link`, `Navigate`, `useNavigate`, `Helmet`, `isNotFoundError`, `useCartActions`, `useFavorites`, `useProductQuery`, `AttributeIcon`, `PriceBox`, `ProductImage`, `NotFoundPage`, `PdpRecommendationsSection`.
- **Behavior:** Smooth-scrolls to top on `:slug` change; renders breadcrumbs, gallery, optimistic `Save`/`Saved` toggle, `PriceBox`, assurance badges, WAI-ARIA APG keyboard-accessible `Description` and `Technical Specs` tabs (`@luiquecruz/ui/tabs`, `ArrowLeft`/`ArrowRight`/`Home`/`End`), full-width `<PdpRecommendationsSection key={product.slug} />` cleanly below the 2-column desktop grid, and a sticky bottom floating action bar.

### `SearchResultsPage` (`apps/storefront/src/pages/SearchResultsPage/SearchResultsPage.tsx`)
- **Route:** `/search` (lazy-loaded chunk wrapped in `<ErrorBoundary>` + `<Suspense>` inside `App.tsx`)
- **Dependencies:** `react-instantsearch@7.55.1` (`InstantSearch`, `useSearchBox`, `useInfiniteHits`, `useInstantSearch`, `useConfigure`), `useStorefrontSearchClient`, `useCartActions`, `parseSearchUrlQuery`, `ProductCard`, `Helmet`.
- **Behavior:** Driven by `?q=` updated from `SearchBar`, skips API calls on empty queries, renders infinite pagination (`hitsPerPage = 24`) with `offset <= 200` cutoff message, announces counts via `aria-live="polite"`, and displays a DEV-only `mode` + latency badge.

### `CartPage` (`apps/storefront/src/pages/CartPage/CartPage.tsx`)
- **Route:** `/cart`
- **Subcomponents (`apps/storefront/src/pages/CartPage/components/`):** Memoized `CartHeader`, `CartItemRow`, `CartPromoBox`, `CartShippingSelector`, `CartOrderNote`, `CartOrderSummary`, and `CartCrossSellSection`.
- **Dependencies:** Granular Redux cart hooks (`src/hooks/useCart.ts`), `useCartQuoteSync`, `useCurrency`, `useDebounce`, `useStockValidationQuery`, `Helmet`.
- **Behavior:** Isolates re-renders strictly to affected cart sections; handles quantity clamping with visible inset `focus-visible` outlines, debounced stock validation, promo codes (`MINIE10`, `MINIE20`, `FREESHIP`), server-quoted shipping selection, order notes, empty state, and inline cross-sell adds; navigates to `/checkout` on **Proceed to Checkout**.

### `CheckoutPage` (`apps/storefront/src/pages/CheckoutPage/CheckoutPage.tsx`)
- **Route:** `/checkout` (lazy-loaded chunk wrapped in `<ErrorBoundary>` + `<Suspense>` inside `App.tsx`)
- **Subcomponents (`apps/storefront/src/pages/CheckoutPage/`):** `CheckoutErrorSummary`, `CheckoutIdentificationSection`, `CheckoutDeliverySection`, `CheckoutPaymentSection`, `CheckoutOrderSummary`, and `CardBrandIcon`.
- **Dependencies:** `checkoutFormSchema`, `calculateInstallmentSchedule`, `detectCardBrand` (`@minieshop/contracts/checkout/client`), `useCheckoutServices`, `useCreateOrderMutation`, `usePostalCodeLookup`, `useMidFlightCartReconciliation`, `useCartQuoteSync`, `useCartSummaryState`, `Helmet`.
- **Behavior:** Renders empty-cart guard, pre-submit simulation notice, sticky desktop summary + collapsible mobile top summary, 3 numbered sections (`1. Identification`, `2. Delivery`, `3. Payment`), accessible `ErrorSummary` focus + field jumps, "reward early, punish late" validation, CEP auto-fill with pending-edit protection, Pix & 1x–12x Credit Card installments, deterministic `0002` decline -> 1-click Switch to Pix, and PCI-safe mid-flight cart reconciliation before navigating to `/checkout/confirmation/:orderId`.

### `OrderConfirmationPage` (`apps/storefront/src/pages/OrderConfirmationPage/OrderConfirmationPage.tsx`)
- **Route:** `/checkout/confirmation/:orderId` (lazy-loaded chunk wrapped in `<ErrorBoundary>` + `<Suspense>` inside `App.tsx`)
- **Subcomponents:** `PixPaymentPanel` (`apps/storefront/src/pages/OrderConfirmationPage/PixPaymentPanel.tsx`), `CardBrandIcon`.
- **Dependencies:** `useOrderConfirmationQuery`, `formatMoney`, `formatCep`, `Helmet`.
- **Behavior:** Displays simulation notice, order number & status badge, inline JSX `<svg>` Pix QR code + copyable code + 1h countdown/expired recovery (`cancelled`), or safe Credit Card summary + masked CPF + pricing breakdown + non-blocking account teaser + missing-order fallback.

### `NotFoundPage` (`apps/storefront/src/pages/NotFoundPage/NotFoundPage.tsx`)
- **Route:** `*` (and unknown product slugs)
- **Behavior:** Renders inside `RootLayout`'s `<main>` using `@luiquecruz/ui/container` and `@luiquecruz/ui/card`, sets 404 SEO metadata via `<Helmet>`, and provides a recovery link back to `/`.

---

## Reusable Components

### `ErrorBoundary` (`apps/storefront/src/components/ErrorBoundary/ErrorBoundary.tsx`)
- **Purpose:** Fault boundary wrapping `App` routes and lazy `<Suspense><SearchResultsPage /></Suspense>`.
- **Behavior:** Uses `getDerivedStateFromProps` with `resetKey` (location key) so healthy children never remount on navigation, displays an accessible `role="alert"` fallback with retry/reload recovery, and supports chunk-load retry.

### `ApiDebugFab` (`apps/storefront/src/components/ApiDebugFab/ApiDebugFab.tsx`)
- **Purpose:** Lazy-loaded DEV-only bottom-left floating control panel (`useDevChaos`) for toggling `chaos.delay` and `chaos.fail` and invalidating React Query cache.
- **Behavior:** Mobile-constrained popover width (`w-80 max-w-[calc(100vw-2.5rem)]`), focus management on open/Escape/close, and tree-shaken from production builds.

### `AttributeIcon` (`apps/storefront/src/components/AttributeIcon/AttributeIcon.tsx`)
- **Purpose:** Maps catalog attribute `iconKey` identifiers to crisp inline vector SVGs (`aria-hidden="true"`).

### `CatalogFilters` (`apps/storefront/src/components/CatalogFilters/CatalogFilters.tsx`)
- **Purpose:** Responsive sidebar/drawer filter panel rendering category tree, price bounds, in-stock toggle, and disjunctive attribute facets synchronized to URL search parameters, adopting `@luiquecruz/ui/button`, `@luiquecruz/ui/input`, and `@luiquecruz/ui/badge`.

### `Navbar` (`apps/storefront/src/components/Navbar/Navbar.tsx`)
- **Purpose:** Persistent sticky top navigation bar across all routes.
- **Dependencies:** `Link`, `Container`, `Badge`, `IconButton`, `Select`, `Button`, `useCartBadge`, `useCurrency`, `useTheme`, `useI18n`, `SearchBar`.
- **Behavior:** Displays brand link (`/`), global `SearchBar`, accessible 3-way `System / Light / Dark` inline-SVG theme toggle, independent language (`EN` / `PT-BR`) and currency (`BRL` / `USD` / `EUR`) selectors, and isolated cart badge toggle button.

### `PriceBox` (`apps/storefront/src/components/PriceBox/PriceBox.tsx`)
- **Purpose:** Standardized server-authoritative `PriceDTO` display (`PriceBoxProps`) formatting integer cents via `useCurrency().formatPrice`, rendering strikethrough regular price and discount badge when `hasDiscount` is true.

### `ProductCard` (`apps/storefront/src/components/ProductCard/ProductCard.tsx`)
- **Purpose:** Catalog, search, and recommendation card (`ProductCardProps`).
- **Behavior:** Uses `useCartActions()` (no subscription to full cart state), wraps image link and optimistic favorite `IconButton` without nested interactive elements, displays category/stock `Badge` pills, highlight chips, `PriceBox`, and `Add to Cart` `Button`.

### `ProductImage` (`apps/storefront/src/components/ProductImage/ProductImage.tsx`)
- **Purpose:** Responsive `<picture>`/`<img>` renderer consuming `ImageDTO` (`srcset`, `sizes`, `aspectRatio`, blur placeholder, and inline SVG fallback per `ADR-0005`).

### `SearchBar` (`apps/storefront/src/components/SearchBar/SearchBar.tsx`)
- **Purpose:** Persistent global WAI-ARIA APG autocomplete combobox (`useCombobox` from `@luiquecruz/ui/combobox`, `Spinner`, `IconButton`, and `useSearchSuggestQuery`).
- **Behavior:** Queries `GET /search/suggest` after 200ms debounce (>= 2 trimmed chars, max 8 suggestions + "See all results"), navigates directly via `suggestion.categorySlug` to `/:category/:slug` or to `/search?q=`, and stays synced with `?q=` on `/search`.

### `RecommendationCarousel` (`apps/storefront/src/components/RecommendationCarousel/RecommendationCarousel.tsx`)
- **Purpose:** Reusable accessible horizontal product carousel (`R05.4`) composing `@luiquecruz/ui/carousel`, `@luiquecruz/ui/skeleton`, `@luiquecruz/ui/card`, and `@luiquecruz/ui/alert`.
- **Behavior:** Composes `Carousel.Root`/`Header`/`Title`/`Controls`/`Track`/`Slide` (`ProductCard`), CSS `scroll-snap-type: x mandatory`, `overscroll-behavior-x: contain`, `prefers-reduced-motion`, Prev/Next focus redirection, zero-CLS skeleton, explicit `showErrorDebug?: boolean` prop, and silent collapse on empty/error.

### `PdpRecommendationsSection` & `CartCrossSellSection`
- `PdpRecommendationsSection`: Keyed by `product.slug`, placed full-width below the 2-column PDP grid, triggers a single `GET /products/:slug/recommendations?types=related,upsell` request once `useInView({ rootMargin: '200px 0px' })` latches (`CLS = 0`).
- `CartCrossSellSection`: `React.memo` section below the Cart layout reading `useRecentCartProductIds()`, client-filtering cart items (`keepPreviousData`), and invoking `addToCart` + `closeCart` inline without opening `MiniCart`.

### `MiniCart` (`apps/storefront/src/components/MiniCart/MiniCart.tsx`)
- **Purpose:** Global right-aligned modal drawer composing `@luiquecruz/ui/drawer` (`Drawer.Root`, `Header`, `Title`, `Close`, `Body`, `Footer`) plus `Badge`, `Alert`, `Button`, `IconButton`, `Skeleton`, and `Spinner`.
- **Behavior:** Delegates native `<dialog>.showModal()`, pure-CSS backdrop scroll containment, `Escape` / drag-safe backdrop dismissal, and trigger focus restoration to `@luiquecruz/ui/drawer`, syncs server repricing via `useCartQuoteSync(isOpen)`, validates stock per item with 300ms debounce, and navigates to `/cart` on **View Full Cart**.
