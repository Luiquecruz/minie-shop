# Utilities Inventory (Incremental)

Tracks pure, framework-agnostic utility modules under `apps/storefront/src/utils/` and shared Design System token utilities in `packages/ui/src/utils/`.

*(Note: `cn.ts` was promoted from `apps/storefront/src/utils/cn.ts` into `@luiquecruz/ui/tokens` (`packages/ui/src/utils/cn.ts`) in Phase 8 Slice 1 (`ADR-0025`). Legacy `src/utils/price.ts` and client-side FX conversion helpers were deleted as part of the server-authoritative pricing policy (`ADR-0017`, `ADR-0018`).)*

---

## Summary Table

| Module | Path | Exports | Purpose |
| :--- | :--- | :--- | :--- |
| `cn.ts` | `packages/ui/src/utils/cn.ts` *(re-exported via `@luiquecruz/ui/tokens`)* | `cn`, `ClassValue` | Conditional class name composition & Tailwind CSS v4 utility conflict resolution (`clsx` + `tailwind-merge`) |
| `currency.ts` | `apps/storefront/src/utils/currency.ts` | `SUPPORTED_CURRENCIES`, `SUPPORTED_CURRENCY_LIST`, `DEFAULT_CURRENCY`, `isCurrencyCode` | Display metadata and runtime type guard for supported ISO-4217 currencies (`BRL`, `USD`, `EUR`) — zero client FX rates |
| `money.ts` | `apps/storefront/src/utils/money.ts` | `formatMoney`, `formatCents` | Integer-cents `MoneyDTO` formatting via `Intl.NumberFormat` at the UI display boundary |
| `catalogUrlParams.ts` | `apps/storefront/src/utils/catalogUrlParams.ts` | `CatalogUrlState`, `parseCatalogUrlParams`, `serializeCatalogUrlParams`, `hasActiveCatalogFilters` | Zod-validated parsing and canonical serialization of PLP filter/sort `URLSearchParams` |
| `checkoutMasks.ts` | `apps/storefront/src/utils/checkoutMasks.ts` | `formatCpf`, `maskCpf`, `formatCep`, `formatBrazilPhone`, `formatCardNumber`, `formatCardExpiry` | Pure progressive input formatters and PCI/PII-safe CPF masker (`***.***.***-XX`) for checkout |
| `searchUrlParams.ts` | `apps/storefront/src/utils/searchUrlParams.ts` | `MAX_SEARCH_QUERY_LENGTH`, `parseSearchUrlQuery`, `serializeSearchUrlQuery` | Plain TypeScript trimming and length capping (`200` chars) of `/search?q=` |

---

## Module Details

### `packages/ui/src/utils/cn.ts` (`@luiquecruz/ui/tokens`)
- **`cn(...inputs: ClassValue[]): string`:** Wraps `twMerge(clsx(inputs))` so conditional Tailwind v4 utility classes resolve predictably without specificity clashes (`ADR-0024`, `ADR-0025`). Consumed by `apps/storefront` via `import { cn } from '@luiquecruz/ui/tokens'`.

### `apps/storefront/src/utils/currency.ts`
- **`DEFAULT_CURRENCY: CurrencyCode`:** `'BRL'`
- **`SUPPORTED_CURRENCIES: Record<CurrencyCode, CurrencyConfig>`:**
  - `BRL`: `{ code: 'BRL', label: 'BRL (R$)', symbol: 'R$', locale: 'pt-BR' }`
  - `USD`: `{ code: 'USD', label: 'USD ($)', symbol: '$', locale: 'en-US' }`
  - `EUR`: `{ code: 'EUR', label: 'EUR (€)', symbol: '€', locale: 'de-DE' }`
- **`isCurrencyCode(value: string): value is CurrencyCode`:** Strict runtime type guard accepting only `'BRL' | 'USD' | 'EUR'`.

### `apps/storefront/src/utils/money.ts`
- **`formatMoney(money: MoneyDTO, locale = 'pt-BR'): string`:** Truncates finite integer cents safely (`safeCents / 100`) and formats with `Intl.NumberFormat(locale, { style: 'currency', currency })`. Never performs currency conversion.
- **`formatCents(amountCents: number, currency = 'BRL', locale = 'pt-BR'): string`:** Convenience wrapper over `formatMoney`.

### `apps/storefront/src/utils/catalogUrlParams.ts`
- **`parseCatalogUrlParams(searchParams: URLSearchParams): CatalogUrlState`:** Validates `category`, `q`, `minPrice`, `maxPrice`, `inStock`, `sort` (`clientProductSortSchema` from `@minieshop/contracts/catalog/client`), `attr.<code>`, and `attr.<code>.{min,max}` via a shared `parseParam` Zod helper; drops inverted `min > max` ranges cleanly without throwing.
- **`serializeCatalogUrlParams(state: CatalogUrlState): URLSearchParams`:** Produces canonical sorted query parameters matching backend API parameter names.
- **`hasActiveCatalogFilters(state: CatalogUrlState): boolean`:** Reports whether any non-default catalog filter is active.

### `apps/storefront/src/utils/searchUrlParams.ts`
- **`parseSearchUrlQuery(searchParams: URLSearchParams): string`:** Trims and caps `?q=` to `MAX_SEARCH_QUERY_LENGTH` (`200`).
- **`serializeSearchUrlQuery(query: string): URLSearchParams`:** Serializes a normalized non-empty query into `?q=`.
