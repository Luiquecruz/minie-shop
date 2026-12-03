# SDD-0008: Phase 9 — Checkout & Order Confirmation (Frontend-First)

- **Status:** Implemented
- **Phase:** Phase 9 — Checkout & Order Confirmation (Frontend-First)
- **Author:** Antigravity (with `frontend-engineer`)
- **Date:** 2026-12-02
- **Related ADRs:** [`ADR-0001`](../adr/0001-frontend-architecture-baseline.md), [`ADR-0017`](../adr/0017-camada-dados-storefront-repositorio-cursor-rotas.md), [`ADR-0018`](../adr/0018-multicurrency-pricing-and-storefront-i18n.md), [`ADR-0023`](../adr/0023-monorepo-package-boundaries-stack-typescript-and-contracts.md), [`ADR-0024`](../adr/0024-tailwind-v4-semantic-tokens-and-theme-activation.md), [`ADR-0025`](../adr/0025-design-system-package-architecture-and-rsc-contract.md), [`ADR-0026`](../adr/0026-storybook-mcp-testing-pyramid-and-publishing-pipeline.md)
- **Supersedes:** [`SDD-0001`](./0001-dedicated-cart-and-checkout.md) *(Increment 3 Checkout placeholder)*

---

## 1. Problem Statement & Goal

`CartPage` (`/cart`) and `MiniCart` currently terminate in placeholder checkout notices (`cart.checkoutNotice` / `miniCart.checkoutNotice`), and PDP **Buy Now** adds to cart without advancing the shopper into a purchase flow. Users need a complete, accessible, resilient **Checkout & Order Confirmation** experience (`/checkout` and `/checkout/confirmation/:orderId`) that completes the storefront shopping journey while establishing clean domain contracts and repository ports ready for a subsequent full-stack Orders backend.

### Research Grounding (E-Commerce UX & Brazil Payment Benchmarks)
The flow structure, field count, error recovery, and payment UX are grounded in empirical e-commerce checkout research:
- **Baymard Institute Checkout Usability Benchmarks:**
  - Average global cart/checkout abandonment sits around **~70.22%** overall and **~80%** on mobile devices.
  - Optimal checkout forms contain **12–14 form elements**; unnecessary fields or multi-step friction measurably depress conversion.
  - **62%** of e-commerce sites fail to make **Guest Checkout** prominent, forcing account-creation walls before purchase.
  - **14%** of shoppers abandon checkout when a phone number is required without explaining *why* it is needed (e.g., delivery notifications).
  - **55%** of sites fail to provide **postal code / address auto-fill**, increasing typing errors on mobile.
  - **72%** of accordion-style checkouts fail to summarize completed steps clearly, disorienting shoppers during final review.
- **Brazil Payment Market Dynamics:**
  - **Pix** leads transaction volume (**~42%** of e-commerce transactions), while **credit cards** lead total revenue (**~64%**) largely driven by installment plans (*parcelamento*).
  - Offering **Pix and installment credit cards side-by-side**—paired with clear, non-destructive decline recovery (e.g., 1-click switch to Pix preserving all form inputs)—directly targets both conversion volume and high-ticket completion.

### Engineering Goals
1. **Single Zod 4 Source of Truth:** Author one Zod 4 (`4.6.7`) checkout schema in `@minieshop/contracts/checkout` (`z.infer` / `z.input`) that validates the storefront form, drives unit/integration tests, and prepares the future `POST /orders` server contract—without duplicating validation rules or leaking server-only schemas into the storefront bundle (`SDD-0007`).
2. **Screen-Reader-First Accessible Validation:** Pair a focused top-level Error Summary (`Alert` `role="alert"`) on invalid submit with field-level `aria-describedby` and `aria-invalid="true"` wiring via `@luiquecruz/ui/input` (`Field`), announcing errors clearly without flooding assistive technologies with simultaneous assertive regions.
3. **Strict Boundary Parsing (`.safeParse()`):** Validate every untrusted boundary—checkout form submission, repository `OrderConfirmationDTO` responses, external postal code lookup payloads, and `sessionStorage` confirmation snapshots—using `.safeParse()`, never throwing `.parse()` in UI code.
4. **Zero New Runtime Dependencies & Frozen Cart Safety:** Deliver the checkout form first as a clean, hand-controlled React 19 + Zod 4 form (zero new runtime dependencies; no ADR required) while keeping `cartSlice.ts` reducer logic 100% frozen (consuming only `useCart*` facade hooks and existing `clearCart()`).

---

## 2. Scope

### In Scope
- **Shared Checkout Contracts (`packages/contracts`):**
  - Add `packages/contracts/src/checkout/public.ts` (server-side `.strict()` / `z.strictObject` request & response DTOs) and `packages/contracts/src/checkout/client.ts` (tolerant `z.object` + `z.toZod<DTO>()` response schemas, shared checkout form schema with stable i18n error codes, and pure integer-cent installment schedule helper).
  - Export `./checkout/client` (and `./checkout` re-exports in root barrel for backend/Node consumers), verified by `publint --strict` and `contracts.test.ts`.
- **Non-Breaking `@luiquecruz/ui` Prep (`packages/ui`):**
  - Add React 19 `ref` prop support (`ref?: Ref<HTMLInputElement>` / `ref?: Ref<HTMLSelectElement>`) to `Input` (`@luiquecruz/ui/input`) and `Select` (`@luiquecruz/ui/select`) to enable programmatic focus on the first invalid field (and future React Hook Form `register()` compatibility).
  - Add optional `errorLiveMode?: 'alert' | 'none'` (default `'alert'` for full backward compatibility) to `Field` (`@luiquecruz/ui/input`) so multi-field forms can announce via a single Error Summary while keeping `aria-describedby` + `aria-invalid="true"` intact on every field.
  - Update `@luiquecruz/ui` unit tests, Storybook stories/play checks, and Linux Docker visual baselines if rendered visuals change.
- **Storefront Routes (`apps/storefront`):**
  - `/checkout` (`CheckoutPage`) and `/checkout/confirmation/:orderId` (`OrderConfirmationPage`) mounted inside `RootLayout` (single `<main id="main-content">`).
- **Ports, Adapters & DI (`apps/storefront`):**
  - `CheckoutRepository` port (`domain/repositories/CheckoutRepository.ts`) + `MockCheckoutRepository` (`infrastructure/repositories/MockCheckoutRepository.ts`) with PCI-safe `sessionStorage` order snapshot persistence so page reloads on `/checkout/confirmation/:orderId` remain resilient.
  - `PostalCodeLookupPort` (`domain/repositories/PostalCodeLookupPort.ts`) + `ViaCepLookupAdapter` (`AbortSignal`, `2500ms` timeout, tolerant Zod `.safeParse()` at boundary, silent fallback to manual input) + `MockPostalCodeLookupAdapter` (deterministic in tests/CI).
  - Composition-root injection via dedicated providers in `apps/storefront/src/main.tsx` (matching `ProductRepositoryProvider` and Oxlint layer guards).
- **Hand-Controlled React 19 + Zod 4 Form:**
  - Single-page 3-section checkout (`1. Identification`, `2. Delivery`, `3. Payment`) using `.safeParse()` + leaf-path issue mapping (`issue.path.join('.')` / `z.treeifyError()`), zero new runtime dependencies.
- **Region-Neutral Contracts & `CheckoutRegionCapabilities` Seam:**
  - Extensible `document` discriminated union (`type: 'CPF'` enabled for `BR` today), `CustomerAddressDTO`-aligned `address` shape (`country`, `postalCode`, `street`, `number`, `complement`, `neighborhood`, `city`, `state`), and a `CheckoutRegionCapabilities` capability/feature-flag seam gating regional behaviors (postal code auto-fill, required address fields, document types, payment methods).
- **Checkout Entrypoints:**
  - Wire **Proceed to Checkout** in `CartOrderSummary` (`/cart`) and `MiniCart` (closing the drawer first), and **Buy Now** in `ProductDetailPage`, to navigate to `/checkout`.
- **Reactive Bilingual Copy (`en` + `pt-BR`):**
  - Full `en.ts` and `pt-BR.ts` dictionary parity, with stable Zod error codes translated dynamically via `useI18n()`.

### Out of Scope
- Backend `apps/api` `orders` module, `POST /orders`, PostgreSQL `orders` schema migrations, server-side stock reservation, server-side promo coupon validation, and Mailpit order confirmation emails *(deferred to the subsequent full-stack Checkout Backend SDD)*.
- React Hook Form + `@hookform/resolvers/zod` migration *(optional future ADR-gated increment after measuring controlled form ergonomics)*.
- Customer Auth / Login / Register UI and `/me/addresses` prefill *(separate Identity UI SDD)*.
- Live multi-region activation or geolocation for `US` / `EU` *(the schema and `CheckoutRegionCapabilities` seam are established now; regional rollouts plug in later via feature flags)*.
- Real payment gateway SDKs, tokenization, or PCI-DSS card storage.
- Any modification to frozen `apps/storefront/src/store/slices/cartSlice.ts` reducer business logic *(checkout consumes only existing `useCart*` hooks and `clearCart()`)*.

---

## 3. Functional Requirements

1. **FR-1 — Guest-First Entrypoints & Empty-Cart Guard:**
   - Clicking **Proceed to Checkout** in `CartOrderSummary` navigates directly to `/checkout`.
   - Clicking **Proceed to Checkout** in `MiniCart` closes the drawer (`closeCart()`) and navigates to `/checkout`.
   - Clicking **Buy Now** in `ProductDetailPage` adds the product to cart, closes `MiniCart` (`closeCart()`), and navigates directly to `/checkout` (no dead-end toast).
   - Visiting `/checkout` with an empty cart (`!hasItems`) renders an accessible empty state with recovery links back to `/` (**Explore Catalog**) and `/cart` (**View Cart**), and sets dynamic `<Helmet>` `<title>` (`Checkout | Minie Shop`).

2. **FR-2 — Single-Page 3-Section Layout & Mobile-First Summary:**
   - Render a clean, numbered 3-section single-page checkout flow (no hidden accordion steps that lose summary context):
     1. **Section 1 — Identification:** Full name, email, phone, and customer tax/identity document.
     2. **Section 2 — Delivery:** Delivery address fields (with postal code auto-fill) and read-only/changeable shipping method summary synced with `useCartShippingState()` / `useCartQuoteSync()`.
     3. **Section 3 — Payment:** Payment method selector (`Pix` vs. `Credit Card`), conditional card fields + installment selector, and primary submit CTA showing the final payable amount.
   - **Desktop (`>= 1024px`):** 2-column grid (`minmax(0, 1fr)` form column + sticky `380px` Order Summary sidebar) displaying line items, subtotal, applied promo discount, shipping cost, installment interest line (when `installments >= 6`), final total, and an **Edit cart** link (`/cart`).
   - **Mobile (`< 1024px`, verified at `390px`):** Collapsible Order Summary bar (native `<details>`/`<summary>` or accessible disclosure button) pinned at the top of the flow *before* Section 1 showing item count and total upfront so mobile shoppers never lose sight of totals before entering data.

3. **FR-3 — Region-Neutral `document` & `address` Contracts + Smart Feature-Flag Seam:**
   - **`document` Discriminated Union:** Keyed by `type`. In `SDD-0008`, `BR` enables `{ type: 'CPF'; value: string }` with client-side input masking (`000.000.000-00`), Zod digit normalization (11 digits), strict **mod-11 check-digit validation** (rejecting repeated-digit sequences like `111.111.111-11`), and a `<Field description>` explaining why it is required (electronic invoice *NF-e* & Pix confirmation). The union design cleanly accommodates future regional variants (`CNPJ`, `VAT`, `NIF`, `TIN`, or optional/omitted document in `US`/`EU`).
   - **`address` Schema Alignment:** Matches `CustomerAddressDTO` 1:1 (`country` defaulting to `'BR'`, `postalCode` instead of `cep`, `street`, `number`, optional `complement`, `neighborhood`, `city`, and `state` using `@luiquecruz/ui/select` backed by Zod-free `BRAZIL_UFS`).
   - **`CheckoutRegionCapabilities` Seam:** Introduce a typed capability registry (`apps/storefront/src/config/checkoutRegionCapabilities.ts`) defining:
     - `country: 'BR' | (string & {})`
     - `supportedDocumentTypes: readonly DocumentType[]` (default `['CPF']`)
     - `postalCodeLookupEnabled: boolean` (default `true` for `BR`)
     - `requiredAddressFields: readonly AddressFieldKey[]` (default `['postalCode', 'street', 'number', 'neighborhood', 'city', 'state']`)
     - `enabledPaymentMethods: readonly PaymentMethod[]` (default `['pix', 'credit_card']`)
     This allows future regional feature flags to toggle ViaCEP vs. US/EU address lookups, required fields, document types, and payment options without schema breaking changes.

4. **FR-4 — Phone Formatting & Rationale:**
   - Mask Brazilian phone numbers dynamically as `(11) 99999-9999` (11 digits) or `(11) 9999-9999` (10 digits), normalize in Zod to E.164 `+55XXXXXXXXXX(X)` (matching `brazilPhoneSchema` semantics), and render a `<Field description>` explaining that the phone number is used strictly for delivery updates.

5. **FR-5 — Postal Code Auto-Fill (`PostalCodeLookupPort`):**
   - When `capabilities.postalCodeLookupEnabled` is `true` and `postalCode` reaches 8 raw digits (e.g., `01001-000`), automatically trigger `PostalCodeLookupPort.lookup(digits, signal)`.
   - `ViaCepLookupAdapter` calls `https://viacep.com.br/ws/${digits}/json/` with an `AbortController` enforcing a **`2500ms` timeout** (plus caller `AbortSignal` cancellation on rapid re-typing or unmount), parses the external JSON strictly through a tolerant Zod `.safeParse()` schema (handling ViaCEP's `{ erro: true }` response), and maps valid results to `{ street, neighborhood, city, state }`.
   - Populates `street`, `neighborhood`, `city`, and `state` while keeping **every address field editable** (never locked read-only), tracks which of those fields were edited by the shopper since the lookup started (or already hold non-empty shopper-entered edits during that request) and ignores the lookup response for those edited fields while still populating unchanged fields, announces successful auto-fill via a polite `role="status"` live region, and falls back **silently** to manual entry (no blocking error modal) on timeout, network error, or unknown CEP.
   - Unit and integration tests inject `MockPostalCodeLookupAdapter` so CI and Vitest never hit the live network.

6. **FR-6 — Payment Selection (`pix` & `credit_card`):**
   - Model payment as `z.discriminatedUnion('method', [...])` over `['pix', 'credit_card']`, displayed unconditionally in `SDD-0008` (regional filtering plugs into `CheckoutRegionCapabilities` later):
     - **`pix`:** Requires no extra card inputs and enables submission immediately. Confirmed Pix orders include an inline SVG QR code, a copyable Pix *copia e cola* payload (with copy confirmation feedback), and a **1-hour expiration** (`expiresAt = createdAt + 60 min`) displayed with a clear countdown/timestamp.
       - *Pix Expiration Domain Rule:* Unpaid Pix orders transition to `status: 'cancelled'` once `Date.now() > Date.parse(expiresAt)`. In `MockCheckoutRepository`, reading/reloading a persisted order past `expiresAt` reconciles its status to `'cancelled'` and renders clear retry guidance on `/checkout/confirmation/:orderId` (authoritative backend worker transition is deferred to the Checkout Backend SDD).
     - **`credit_card`:** Expands masked and Zod-validated inputs:
       - **Card Number:** Grouped digit formatting, **Luhn check-digit validation**, and live brand detection for **Visa, Mastercard, Elo, Amex, and Hipercard** displayed as a crisp inline vector `<svg>` badge inside the input's `endAdornment`.
       - **Cardholder Name:** Trimmed minimum length (`>= 2` chars).
       - **Expiration (`MM/YY`):** Valid calendar month (`01`–`12`) and **not expired** relative to the current month/year.
       - **CVV:** Strictly **4 digits for Amex** and **3 digits for all other brands**.
       - **Installment Selector (`1x`–`12x`):** Powered by a pure **integer-cents** schedule helper in `@minieshop/contracts/checkout` (`calculateInstallmentSchedule(baseTotalCents, maxInstallments = 12)`):
         - `1x`–`5x`: **interest-free (`0%` interest; `adjustedTotalCents === baseTotalCents`)**.
         - `6x`–`12x`: **incremental interest** (explicit deterministic schedule, e.g., monthly rate applied per tier with `adjustedTotalCents = Math.round(...)` and `interestCents = adjustedTotalCents - baseTotalCents` strictly in integer cents).
         - **Exact Remainder Distribution (Zero Rounding Drift):** When `adjustedTotalCents` does not divide evenly by `count`, compute `installmentCents = Math.floor(adjustedTotalCents / count)` and `remainderCents = adjustedTotalCents % count`, adding `remainderCents` to the first installment (`firstInstallmentCents = installmentCents + remainderCents`, with `hasRemainder = remainderCents > 0`) so `firstInstallmentCents + installmentCents * (count - 1) === adjustedTotalCents` holds strictly for every tier.
         - Selecting `6x`–`12x` updates the Order Summary live to show the installment interest line and updated grand total in the active display currency (`BRL` / `USD` / `EUR`) via `useCurrency().formatPrice`.
       - **Deterministic Decline & Recovery Flow:** During client-side submission, `CheckoutPage` detects a documented test decline card number (e.g., valid Luhn test card ending in `0002`, documented in code/tests) and passes only a non-sensitive `simulateDecline: true` flag (never raw PAN/CVV) to `MockCheckoutRepository`, which returns a structured `ApiError` (`PAYMENT_DECLINED`). The UI renders a focused `Alert` (`tone="danger"`, `role="alert"`) with a 1-click **"Switch to Pix"** CTA that switches `payment.method` to `'pix'` while preserving 100% of entered customer and delivery inputs.

7. **FR-7 — Shared Schema, `z.infer` & "Reward Early, Punish Late" Validation:**
   - One canonical `checkoutFormSchema` in `@minieshop/contracts/checkout/client` exports both `CheckoutFormInput = z.input<typeof checkoutFormSchema>` and `CheckoutFormValues = z.infer<typeof checkoutFormSchema>` and is imported directly by `CheckoutPage` and all form/contract unit tests.
   - Schema refinements emit stable, framework-free error codes (e.g., `'checkout.error.invalidCpf'`, `'checkout.error.invalidCep'`, `'checkout.error.cardExpired'`), which the UI translates reactively via `useI18n()` so switching `EN` <-> `PT-BR` immediately updates visible validation messages.
   - **Validation Timing:**
     - Validate an individual field on `onBlur` once touched (no premature errors while typing for the first time); when a single field fails `onBlur` validation, announce the newly triggered error via a single polite live region (`role="status"` / `aria-live="polite"`), while suppressing per-field polite announcements on batch submit so only the assertive top-level Error Summary speaks.
     - Re-validate on `onChange` **only** for fields that currently display an error, clearing the error immediately as soon as the input becomes valid ("reward early, punish late").
     - Run full `checkoutFormSchema.safeParse(formValues)` on form submit and map nested leaf errors directly from `result.error.issues` keyed by `issue.path.join('.')` (e.g., `'address.postalCode'`, `'address.street'`, `'document.value'`, `'payment.cardNumber'`)—or `z.treeifyError(result.error)`—so nested fields under `address`, `document`, and `payment` bind unambiguously to their inputs and Error Summary jump links (avoiding `z.flattenError()`, which collapses nested paths to top-level keys).

8. **FR-8 — Submission Lifecycle, Idempotency, PCI-Safe Mutation & Edge Parsing:**
   - Execute order placement through a TanStack Query `useMutation` hook (`useCreateOrderMutation`, configured with `gcTime: 0`) backed by `CheckoutRepository.createOrder(request, { idempotencyKey, signal })`.
   - **Zero PAN, CVV, or Raw CPF in `MutationCache`:** `CreateOrderRequest` includes the normalized `document` (e.g., `{ type: 'CPF'; value: '12345678909' }` required by the future backend for *NF-e*/Pix) and non-sensitive card metadata (`brand`, `last4`, `cardholderName`, `installments`, plus an optional client-side `simulateDecline` test flag / mock token — never raw PAN or CVV). To prevent TanStack Query from retaining raw `document.value` (or any sensitive input) in `MutationState.variables` / Devtools, `CheckoutPage` validates locally via `checkoutFormSchema.safeParse()`, passes only non-sensitive/masked metadata as mutation `variables`, and supplies the submit-scoped normalized `document` (and card payload for client-side mock authorization) via a short-lived local ref/closure read inside `mutationFn` and cleared immediately in `finally`.
   - Display a clear, non-alarming simulation notice (`Alert` `tone="info"`) before submission on `/checkout` explicitly stating that orders and payments are simulated in this frontend-first release and no real charge is processed.
   - Generate a stable per-attempt `Idempotency-Key` (`crypto.randomUUID()`), reset only after a cart/form edit or a terminal non-retryable error, and guard against double submission while `mutation.isPending` (primary button displays `loading` + `loadingLabel` + `aria-busy`, and in-tab cart mutations are blocked by disabling/hiding `MiniCart` checkout, item removal, quantity, and clear controls while on `/checkout` during submission).
   - Propagate `AbortSignal` and abort in-flight lookup/submission work cleanly on unmount.
   - Validate every `OrderConfirmationDTO` returned by `CheckoutRepository` with tolerant `clientOrderConfirmationDtoSchema.safeParse(...)`, throwing `ContractViolationError` on drift.
   - **In-Flight Cart Snapshot, Observation & Reconciliation:** At submit start, `CheckoutPage` snapshots submitted `items` (initializing `remainingSubmittedQty = submittedQty` and `prevObservedQty = submittedQty` per `productId`) and actively observes any `cart.items` or cross-tab `localStorage` `storage` changes while `isPending` is `true`, setting `hasCartMutatedDuringSubmit = true` on any change. On each observed state or `storage` update for a submitted `productId`, if `nextQty < prevObservedQty`, decrement `remainingSubmittedQty = Math.max(0, remainingSubmittedQty - (prevObservedQty - nextQty))`; then unconditionally update `prevObservedQty = nextQty` on **every** observation (both increases and decreases, handling multi-step sequences such as `2 -> 1 -> 2 -> 1` accurately). Strictly after a validated successful response: coordinate reconciliation inside the Web Locks API (`navigator.locks?.request('minieshop:cart-storage', ...)`, natively supported on `Baseline 2024+` with a direct fallback when `navigator.locks` is absent in jsdom tests) to read the latest persisted `localStorage` snapshot via `readPersistedCartItemsSnapshot()` and check whether persisted storage diverged from the submitted snapshot (even if a delayed cross-tab `storage` event has not fired yet). Call `clearCart()` **only** when both `hasCartMutatedDuringSubmit === false` **and** persisted `localStorage` matches the submitted snapshot; otherwise replay the latest persisted diff into Redux using existing `cartSlice` actions (`addToCart` + `closeCart`, `updateQuantity`, `removeFromCart`), and **then** subtract `remainingSubmittedQty` (`targetQty = Math.max(0, latestQty - remainingSubmittedQty)` via `updateQuantity` / `removeFromCart`) so concurrent cross-tab writes cannot be lost and `cartStorage` persists the merged cart without modifying frozen `cartSlice.ts`, before navigating (`replace: true`) to `/checkout/confirmation/${order.orderId}`.

9. **FR-9 — Order Confirmation Page (`/checkout/confirmation/:orderId`):**
   - Reads the confirmed order via `useOrderConfirmationQuery(orderId)` backed by `CheckoutRepository.getOrderById(orderId)` (persisted in `sessionStorage` by `MockCheckoutRepository` across page refreshes).
   - Displays:
     - A prominent, non-alarming simulation notice (`Alert` `tone="info"`) clarifying that the order and Pix QR code are simulated for this frontend-first release and no real payment or charge was processed.
     - Order number (`orderNumber`), creation timestamp, and status badge (`confirmed` / `awaiting_payment` / `cancelled`).
     - Masked customer document (`***.***.***-XX`) and delivery address summary.
     - Line-item snapshot + pricing breakdown (subtotal, discount, shipping, installment interest if any, grand total formatted in the order's currency via `formatMoney`).
     - Payment details: **Pix** inline SVG QR code + copyable code + 1-hour expiration countdown (or clear expired/`cancelled` state with a CTA to start a new order if `expiresAt` has elapsed) **or** **Credit Card** safe summary (`brand`, `last4`, `installments`, `firstInstallmentCents` / `installmentCents`).
     - Non-blocking post-purchase account-creation teaser card (e.g., *"Save your details for faster checkout next time"* — static/informational CTA pointing to the future Identity flow without gating order confirmation).
     - Clean fallback state if `orderId` is missing or unknown in `sessionStorage`, with a link back to `/`.

---

## 4. UI, Accessibility & Dark Mode Requirements

- **Semantic Tokens & Themes (`ADR-0024`, `ADR-0025`):** Compose exclusively with `@luiquecruz/ui/*` primitives (`Container`, `Card`, `Field`, `Input`, `Select`, `Button`, `Alert`, `Badge`, `Spinner`, `Skeleton`) and Tailwind CSS v4 semantic utilities backed by `@luiquecruz/ui/styles.css` (`light-dark()`). Verify **System / Light / Dark** modes with zero hardcoded hex/rgb surface or text colors and zero FOUC.
- **Zero Emojis:** Use crisp inline vector `<svg>` icons (`aria-hidden="true"` when decorative) for section indicators, lock/security badges, Pix icon, QR code, and card brand marks (Visa, Mastercard, Elo, Amex, Hipercard).
- **Screen-Reader Error Announcement Strategy (WCAG 2.1 AA):**
  - Wrap inline inputs with `<Field error={...} errorLiveMode="none">` so each input maintains programmatic `htmlFor`, `aria-describedby` (description + error ID), and `aria-invalid="true"` without firing 5+ competing `role="alert"` announcements simultaneously on invalid submit.
  - Pair inline `onBlur` validation with a single polite live region (`role="status"` / `aria-live="polite"`) that announces the newly triggered inline error when an individual field fails on blur. On batch submit, suppress per-field polite announcements so only the assertive Error Summary speaks.
  - On failed form submit, render a top-level **Error Summary** (`Alert` `tone="danger"`, `role="alert"`, `tabIndex={-1}`) listing all active errors as clickable buttons/links that move focus directly to the corresponding input via its `ref` (`Input` / `Select` ref forwarding). Move keyboard focus to the Error Summary heading/container on failed submit so screen readers immediately announce the error count and summary.
  - Announce postal code auto-fill completion and Pix code copy confirmation via polite `role="status"` live regions.
- **Autofill & Mobile Keyboards:**
  - Apply standard HTML `autoComplete` tokens: `name`, `email`, `tel`, `postal-code`, `street-address`, `address-level2` (city), `address-level1` (state), `cc-name`, `cc-number`, `cc-exp`, `cc-csc`.
  - Apply appropriate `inputMode`: `email` (email), `tel` (phone), `numeric` (CEP, CPF, card number, expiry, CVV, street number).
- **Responsive Layout & Touch Targets:**
  - All interactive controls (`Button`, radio cards, `Input`, `Select`, mobile summary toggle, error summary links) maintain `>= 44px` comfortable touch targets on mobile.
  - Zero horizontal overflow across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`).
  - Zero `vitest-axe` violations for both `/checkout` and `/checkout/confirmation/:orderId` mounted inside `RootLayout` (single `<main id="main-content">`).

---

## 5. Architecture, Contracts & Implementation Slices

### Affected Files & Modules

- **`packages/contracts/` (`@minieshop/contracts`):**
  - `packages/contracts/src/primitives.ts` — Add Zod-free constants: `PAYMENT_METHODS` (`['pix', 'credit_card']`), `CARD_BRANDS` (`['visa', 'mastercard', 'elo', 'amex', 'hipercard', 'unknown']`), `DOCUMENT_TYPES` (`['CPF']`), `ORDER_STATUSES` (`['confirmed', 'awaiting_payment', 'cancelled']`), `CHECKOUT_ERROR_CODES`, `PIX_EXPIRATION_MS` (`3_600_000`), `MAX_INSTALLMENTS` (`12`), `INTEREST_FREE_INSTALLMENTS` (`5`).
  - `packages/contracts/src/checkout/public.ts` — Server-side `z.strictObject` contracts (`createOrderRequestSchema`, `orderConfirmationDtoSchema`, `orderLineItemDtoSchema`, `orderPricingSummaryDtoSchema`, `orderPaymentSummaryDtoSchema`).
  - `packages/contracts/src/checkout/client.ts` — Client-safe subpath exports: `checkoutFormSchema`, `CheckoutFormInput` (`z.input`), `CheckoutFormValues` (`z.infer`), `isValidCpf`, `isValidLuhn`, `detectCardBrand`, `calculateInstallmentSchedule`, `clientOrderConfirmationDtoSchema` (`z.toZod<OrderConfirmationDTO>()`), and `clientViaCepResponseSchema`. Zero runtime imports from `public.ts` or `errors.ts`.
  - `packages/contracts/package.json` — Export `./checkout/client` subpath; verify `publint --strict` and unit tests (`packages/contracts/src/contracts.test.ts`).

- **`packages/ui/` (`@luiquecruz/ui`):**
  - `packages/ui/src/primitives/input/Input.tsx` — Accept `ref?: Ref<HTMLInputElement>` and forward to `<input>`.
  - `packages/ui/src/primitives/select/Select.tsx` — Accept `ref?: Ref<HTMLSelectElement>` and forward to `<select>`.
  - `packages/ui/src/primitives/input/Field.tsx` — Add optional `errorLiveMode?: 'alert' | 'none'` (default `'alert'`).
  - `packages/ui/src/primitives/core-primitives.test.tsx` & stories — Verify ref forwarding and `errorLiveMode="none"` behavior under TS `5.9.3` & `7.0.2` (`test:types:compat`) and dual-theme Storybook `addon-a11y`.

- **`apps/storefront/` (`@minieshop/storefront`):**
  - `src/config/checkoutRegionCapabilities.ts` — `CheckoutRegionCapabilities` interface and default `BR` capability profile.
  - `src/domain/repositories/CheckoutRepository.ts` — Framework-free port (`createOrder`, `getOrderById`).
  - `src/domain/repositories/PostalCodeLookupPort.ts` — Framework-free port (`lookup(postalCode, signal)`).
  - `src/infrastructure/repositories/MockCheckoutRepository.ts` — Simulates order creation, Pix 1h expiration reconciliation, deterministic card decline (`PAYMENT_DECLINED`), and PCI-safe `sessionStorage` persistence (masked document, never PAN/CVV).
  - `src/infrastructure/postalCode/ViaCepLookupAdapter.ts` — `2500ms` timeout, `AbortSignal`, tolerant `.safeParse()` boundary validation, silent fallback.
  - `src/infrastructure/postalCode/MockPostalCodeLookupAdapter.ts` — Deterministic fixture lookup for Vitest & CI.
  - `src/context/CheckoutServicesProvider.tsx` & `checkoutServicesContext.ts` — DI provider wired in `src/main.tsx` (keeps `pages/`/`components/` strictly decoupled from `infrastructure/` per `.oxlintrc.json`).
  - `src/hooks/useCheckout.ts` — Facade hooks (`useCheckoutServices`, `useCreateOrderMutation`, `useOrderConfirmationQuery`, `usePostalCodeLookup`).
  - `src/query/queryKeys.ts` — Add typed `orders.detail(orderId)` and `postalCode.lookup(digits)` keys.
  - `src/utils/checkoutMasks.ts` — Pure display-formatting helpers (`formatCpf`, `formatCep`, `formatBrazilPhone`, `formatCardNumber`, `formatCardExpiry`, `maskCpf`).
  - `src/pages/CheckoutPage/` — `CheckoutPage.tsx` and focused subcomponents (`CheckoutErrorSummary`, `CheckoutIdentificationSection`, `CheckoutDeliverySection`, `CheckoutPaymentSection`, `CheckoutOrderSummary`, `CardBrandIcon`).
  - `src/pages/OrderConfirmationPage/` — `OrderConfirmationPage.tsx` and `PixPaymentPanel` (inline SVG QR + copyable code + 1h countdown / expired state).
  - `src/App.tsx` — Register `/checkout` and `/checkout/confirmation/:orderId` routes inside `RootLayout`.
  - `src/pages/CartPage/components/CartOrderSummary.tsx`, `src/components/MiniCart/MiniCart.tsx`, `src/pages/ProductDetailPage/ProductDetailPage.tsx` — Wire checkout entrypoints to `/checkout`.
  - `src/i18n/en.ts` & `src/i18n/pt-BR.ts` — Complete bilingual checkout, validation error, payment, and confirmation copy.

### Core Contract Shape (Reference)

```ts
// packages/contracts/src/checkout/client.ts (conceptual contract)
export type CheckoutDocument = { type: 'CPF'; value: string }; // extensible union

export type CheckoutPayment =
  | { method: 'pix' }
  | {
      method: 'credit_card';
      cardNumber: string;      // digits only (Luhn + brand validated; NEVER persisted)
      cardholderName: string;
      expiry: string;          // MM/YY (non-expired)
      cvv: string;             // 4 digits for Amex, 3 otherwise (NEVER persisted)
      installments: number;    // integer 1..12
    };

export interface InstallmentOption {
  count: number;                 // 1..12
  interestRatePercent: number;   // 0 for 1..5, incremental for 6..12
  firstInstallmentCents: number; // base installment + remainder cents
  installmentCents: number;      // standard integer cents for remaining installments
  hasRemainder: boolean;         // true when firstInstallmentCents !== installmentCents
  interestCents: number;         // adjustedTotalCents - baseTotalCents (integer cents)
  totalCents: number;            // adjustedTotalCents === firstInstallmentCents + installmentCents * (count - 1)
}
```

### Phased Implementation Slices (4 Reviewable PRs / Increments)

```mermaid
flowchart LR
  S1["Slice 1: @minieshop/contracts/checkout + @luiquecruz/ui ref/Field prep"] --> S2["Slice 2: Ports, Adapters (MockCheckout + ViaCEP), Hooks, Capabilities & i18n"]
  S2 --> S3["Slice 3: CheckoutPage Component, Zod Form, Pix/Card & Tests (unmounted in App.tsx)"]
  S3 --> S4["Slice 4: OrderConfirmationPage, Mount /checkout & Confirmation Routes, Wire Entrypoints, QA & Docs"]
```

> **Route-Coupling Guardrail:** **Slice 3** delivers `CheckoutPage` and its Vitest/`vitest-axe` suite **without** mounting `/checkout` in `App.tsx` yet. **Slice 4** implements `OrderConfirmationPage`, registers **both** `/checkout` and `/checkout/confirmation/:orderId` together in `App.tsx`, and wires the live entrypoints (`CartOrderSummary`, `MiniCart`, and PDP `Buy Now` -> `/checkout`) so `main` never exposes a route whose submission navigates to an unimplemented confirmation route.

1. **Slice 1 — Contracts & Design System Prep:**
   - Implement `packages/contracts/src/checkout/{public,client}.ts`, primitives, installment schedule math (with exact remainder distribution), CPF/Luhn/brand helpers, and contract unit tests (`publint --strict`).
   - Add `ref` forwarding to `@luiquecruz/ui` `Input` & `Select` and optional `errorLiveMode` to `Field`; verify `lint:pkg`, `test:types:compat`, and `test:storybook`.
2. **Slice 2 — Storefront Ports, Adapters, Hooks, Capabilities & i18n:**
   - Implement `CheckoutRegionCapabilities`, `CheckoutRepository`, `MockCheckoutRepository`, `PostalCodeLookupPort`, `ViaCepLookupAdapter`, `MockPostalCodeLookupAdapter`, `CheckoutServicesProvider` wired in `main.tsx`, `useCheckout.ts` (sanitized mutation variables + short-lived submit ref/closure + `gcTime: 0`), `queryKeys.ts`, `checkoutMasks.ts`, and `en.ts`/`pt-BR.ts` dictionaries + adapter unit tests.
3. **Slice 3 — `CheckoutPage` UI, Accessible Validation, Payment & Error Summary (Unmounted in `App.tsx`):**
   - Implement `CheckoutPage` (3 sections, simulation notice `Alert`, sticky desktop summary, collapsible mobile top summary, focused Error Summary with leaf-path issue mapping, polite `onBlur` live error announcement, "reward early, punish late" Zod validation, ViaCEP auto-fill with pending-edit protection, Pix + Credit Card + 1x–12x installments + decline-to-Pix recovery). Do **not** mount `/checkout` in `App.tsx` or wire cart/MiniCart/PDP triggers in this slice.
   - Add comprehensive Vitest + Testing Library + `vitest-axe` (`RootLayout`) tests sharing `checkoutFormSchema`.
4. **Slice 4 — `OrderConfirmationPage`, Route Registration, Entrypoint Wiring, Pix 1h Expiry, Live QA & Docs Sync:**
   - Implement `OrderConfirmationPage` (simulation notice `Alert`, Pix QR SVG, copyable code, 1h expiration + `cancelled` reconciliation on reload, safe card summary, masked CPF, post-purchase account teaser, missing-order fallback) and register **both** `/checkout` and `/checkout/confirmation/:orderId` together in `App.tsx`.
   - Wire `CartOrderSummary`, `MiniCart`, and PDP `Buy Now` entrypoints to navigate to `/checkout` now that the end-to-end flow is complete.
   - Run full Playwright verification across Desktop/Tablet/Mobile and Light/Dark modes, confirm bundle impact (`dist/assets/*.js`), and update `docs/{features,components,hooks,services,utils,design-patterns}.md` and `AGENTS.md`.

---

## 6. Edge Cases, PCI/Privacy & Security Guardrails

- **Strict In-Memory-Only Rule for PAN, CVV & Raw CPF in `MutationCache`:** Full card number (`cardNumber`), security code (`cvv`), and submit-scoped raw `document.value` must live **strictly in short-lived React state/refs** inside `CheckoutPage`. They must **never** be passed in TanStack Query `useMutation` `variables` (`MutationCache` / Devtools) or persisted to Redux, `localStorage`, `sessionStorage`, URL query parameters, analytics, or console/error logs (`reportInput: false` remains enforced across Zod; `useCreateOrderMutation` uses `gcTime: 0`). `CheckoutPage` passes non-sensitive/masked metadata as mutation `variables` and supplies the submit-scoped normalized `document` (for `CreateOrderRequest` NF-e/Pix compatibility) and client-side mock card payload via a short-lived local ref/closure read inside `mutationFn` and cleared immediately in `finally`. `MockCheckoutRepository` retains only safe payment summary fields (`{ brand, last4, installments, firstInstallmentCents, installmentCents, interestCents, totalCents }`).
- **Masked Tax Document in Persisted Snapshots:** `MockCheckoutRepository` stores only the masked document (`***.***.***-XX`) inside `sessionStorage`, never raw 11-digit CPF values.
- **Frozen `cartSlice.ts` Invariant & Mid-Flight Cart Changes:** Zero modifications to `apps/storefront/src/store/slices/cartSlice.ts`. While `isPending` is `true` on `/checkout`, in-tab cart mutations are blocked (disabling `MiniCart` checkout, item, quantity, and clear controls) while `CheckoutPage` actively observes any `cart.items` or cross-tab `localStorage` `storage` changes, tracking `hasCartMutatedDuringSubmit` plus accumulated decreases (`remainingSubmittedQty` and `prevObservedQty` per submitted `productId`: decrementing `remainingSubmittedQty = Math.max(0, remainingSubmittedQty - (prevObservedQty - nextQty))` only when `nextQty < prevObservedQty`, while unconditionally updating `prevObservedQty = nextQty` on every observation, including increases). After a validated successful order response, it calls `clearCart()` **only** when `hasCartMutatedDuringSubmit === false`; otherwise it coordinates the read-replay-reconcile sequence inside `navigator.locks?.request('minieshop:cart-storage', ...)` (native `Baseline 2024+` Web Locks API with a direct fallback when absent in jsdom tests, shared with `cartStorage` listener writes or guarded by verifying the post-read `localStorage` snapshot before committing) to load the latest persisted cart via `cartStorage`, replay the cross-tab diff into Redux via existing `cartSlice` actions (`addToCart` + `closeCart`, `updateQuantity`, `removeFromCart`), and **then** subtract `remainingSubmittedQty` (`targetQty = Math.max(0, latestQty - remainingSubmittedQty)`), preventing lost concurrent cross-tab writes and preserving replacement or cross-tab items. Failed or declined submissions never modify the cart.
- **Currency Mismatch / Quote Staleness on `/checkout`:** `CheckoutPage` runs `useCartQuoteSync(hasItems)` just like `CartPage`; while `isTotalsLoading || hasCurrencyMismatch || quoteError !== null`, the submit CTA stays disabled and displays the retryable quote warning alert so totals are never submitted in a mismatched currency.
- **Double Submission & Unmount Cleanup:** Submit button disables immediately while `useCreateOrderMutation.isPending` is `true`; per-attempt `Idempotency-Key` prevents duplicate mock orders; pending ViaCEP or order requests abort cleanly on unmount via `AbortSignal`.
- **ViaCEP Failure / Offline / Timeout & Pending-Edit Protection:** Any non-200 status, `2500ms` timeout, malformed JSON, or `{ erro: true }` response resolves cleanly to `null` without clearing user-typed fields or blocking checkout submission. If the shopper edits any address field (`street`, `neighborhood`, `city`, `state`) while a CEP lookup is in flight—or if a field already holds shopper-entered edits during that lookup—the arriving lookup response must skip those edited fields and populate only unchanged fields.
- **Cart Emptied in Another Tab / Direct URL Access:** Navigating directly to `/checkout` with an empty cart renders the empty-cart guard; navigating to `/checkout/confirmation/unknown-id` renders a clean not-found recovery card without crashing.

---

## 7. Acceptance Criteria

- [x] `@minieshop/contracts/checkout/client` exports a single canonical `checkoutFormSchema` (`z.input` / `z.infer`), CPF/Luhn/brand validators, integer-cent `calculateInstallmentSchedule`, and tolerant `clientOrderConfirmationDtoSchema` with zero runtime imports from `public.ts` or `errors.ts` (`publint --strict` passes).
- [x] `@luiquecruz/ui` `Input` and `Select` accept React 19 `ref`, and `Field` supports `errorLiveMode?: 'alert' | 'none'` (default `'alert'`), passing `lint:pkg`, `test:types:compat` (TS `5.9.3` & `7.0.2`), and `test:storybook` (dual-theme Light/Dark `addon-a11y`).
- [x] `apps/storefront` keeps `cartSlice.ts` untouched, passes Oxlint with `0` warnings and `0` errors (including root `@minieshop/contracts` barrel ban and layer guards), and introduces zero new runtime dependencies.
- [x] The exact same `checkoutFormSchema` validates both the `/checkout` controlled form and the automated unit/integration test suite.
- [x] Screen-reader validation passes `vitest-axe` inside `RootLayout` (`0` violations): invalid submit moves focus to the top-level Error Summary (`role="alert"`), clicking an error item focuses the target input, and fields expose `aria-invalid="true"` + `aria-describedby`.
- [x] Postal code auto-fill populates editable address fields with `2500ms` timeout, `AbortSignal`, tolerant `.safeParse()`, polite `role="status"` announcement, and silent fallback on failure; tests run offline via `MockPostalCodeLookupAdapter`.
- [x] Both `pix` (inline SVG QR, copyable code, 1h `expiresAt` -> `cancelled` status reconciliation) and `credit_card` (Luhn, live SVG brand badge, non-expired `MM/YY`, 3/4-digit CVV, `1x`–`5x` interest-free & `6x`–`12x` integer-cent interest schedule, deterministic decline + 1-click "Switch to Pix" recovery) work end-to-end in `EN` and `PT-BR`, across `BRL`, `USD`, and `EUR`.
- [x] Zero PAN, CVV, or unmasked CPF values appear in TanStack Query `MutationCache` (`variables`), Redux state, `localStorage`, `sessionStorage`, or console output.
- [x] Both `/checkout` (pre-submit) and `/checkout/confirmation/:orderId` render clear, non-alarming simulation notices (`Alert` `tone="info"`) stating that orders and Pix QR codes are simulated with no real charge.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm audit --audit-level=high`, `pnpm --filter @minieshop/storefront metrics`, and CodeRabbit CLI review pass *(unit/build/Playwright preview QA passed; `metrics` against live Docker API pending Docker stack startup)*.
- [x] Browser flows verified in Light & Dark modes across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`) with `0` horizontal overflow and `0` console/page errors.
- [x] Living docs (`docs/{features,components,hooks,services,utils,design-patterns}.md`, `docs/sdd/README.md`, `AGENTS.md`) updated and `SDD-0008` marked `Implemented`.

---

## 8. Verification Plan

1. **Contract & UI Package Gates (Slice 1):**
   - `pnpm --filter @minieshop/contracts build && pnpm --filter @minieshop/contracts lint:pkg && pnpm --filter @minieshop/contracts test`
   - `pnpm --filter @luiquecruz/ui build && pnpm --filter @luiquecruz/ui lint:pkg && pnpm --filter @luiquecruz/ui test:types:compat && pnpm --filter @luiquecruz/ui test && pnpm test:storybook`
2. **Storefront Unit, Integration & A11y Gates (Slices 2–4):**
   - `pnpm --filter @minieshop/storefront typecheck && pnpm --filter @minieshop/storefront lint && pnpm --filter @minieshop/storefront test`
   - Cover schema parity (`z.infer` / `z.input`), CPF mod-11, Luhn + brand detection, integer-cent installment math (`1x`–`5x` `0%`, `6x`–`12x` interest), ViaCEP timeout/abort/malformed-payload fallback, Pix 1h expiration -> `cancelled`, simulated card decline -> Switch to Pix recovery, `ErrorSummary` focus management, `EN` <-> `PT-BR` live error translation, PCI-safe `sessionStorage` assertions, and `vitest-axe` inside `RootLayout`.
3. **Workspace Build, Security & Bundle Verification:**
   - `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm audit --audit-level=high`
   - Measure before/after raw + gzip sizes of `apps/storefront/dist/assets/*.js` and confirm `react-instantsearch` remains isolated in the lazy `/search` chunk.
4. **Live Browser & Playwright QA:**
   - Run `pnpm --filter @minieshop/storefront metrics` against the live stack (`CLS = 0`, bundle split intact).
   - Validate full checkout flows (Catalog -> Cart/MiniCart/Buy Now -> `/checkout` -> validation error summary -> CEP auto-fill -> Card decline -> Switch to Pix -> `/checkout/confirmation/:orderId` -> hard reload persistence) in Light & Dark modes across `1440×900`, `768×1024`, and `390×844`.
5. **Pre-Approval Review:**
   - Run `git diff --check` and `coderabbit review --agent --uncommitted --include-untracked` and resolve all actionable findings before requesting commit/push approval.
