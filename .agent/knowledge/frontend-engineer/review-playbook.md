# Frontend Review & Audit Playbook — Frontend Engineer Reference

Operational checklists the Frontend Engineer applies when implementing, reviewing, or re-validating `apps/storefront`, `packages/ui`, and the client side of `packages/contracts`. Every finding must cite evidence (`file:line`, command output, or measurement). Opinions without evidence are not findings.

---

## 1. Severity Model

| Severity | Meaning | Examples |
| :--- | :--- | :--- |
| **Critical** | Correctness, security, data loss, or contract break reachable in production. | Client-side FX math, unvalidated external payload rendered, CSRF bypass, cart corruption, nested `<main>`. |
| **High** | Architectural boundary violation, accessibility failure, measurable perf regression, ADR contradiction. | Page importing `infrastructure/`, `vitest-axe` violation, InstantSearch in main chunk, Redux holding server state. |
| **Medium** | Maintainability debt, over-engineering, redundant types, weak tests. | Wrapper hook that only forwards, duplicated schema/type, test querying by class name. |
| **Low** | Style, naming, minor simplification. | Inferable annotation, verbose conditional. |

---

## 2. Over-Engineering Detection Heuristics

Flag and propose a simpler alternative when you see:

1. **Single-implementation abstractions** with no test or ADR justification. *Exception:* `ProductRepository` port is justified (Http + Mock implementations, contract test, `ADR-0017`).
2. **Pass-through layers:** hooks, components, or functions that only forward arguments/props without adding behavior.
3. **Premature generics:** type parameters used by a single caller or always instantiated with the same type.
4. **Speculative configurability:** boolean props or options that no caller sets (see `vercel-composition-patterns` — prefer composition/compound components over boolean prop proliferation).
5. **Effects for derived state:** `useEffect` + `setState` to mirror props/store/query data → compute during render or use selectors.
6. **Duplicated state:** the same data in Redux and TanStack Query, or local state mirroring URL params (URL is the source of truth for PLP filters and `/search?q=`).
7. **Unmeasured memoization:** `useMemo`/`useCallback`/`memo` without a measured re-render problem or referential-stability requirement (no React Compiler is configured in this repo).
8. **Context for static or rarely changing values** that could be module constants or props.
9. **Hand-rolled validators** where a schema already exists (e.g. manual `typeof` chains duplicating a Zod schema).
10. **Defensive code for impossible states** that the type system or a schema already excludes.
11. **Custom implementations of platform primitives** without an ADR (`<dialog>`, `IntersectionObserver`, `light-dark()`, native form validation). *Exception:* APG combobox is justified by `ADR-0020`.

For every flag, state: what to delete or merge, the expected line/complexity reduction, the risk, and the verification command.

## 3. Heavy-Logic Simplification Checklist

- Replace nested ternaries/branches with lookup tables, early returns, or discriminated unions with exhaustive `switch` (`never` check).
- Replace imperative parse/validate/normalize sequences with one schema (`safeParse` at the boundary, typed data inward).
- Extract pure functions from components and test them without rendering.
- Collapse repeated `searchParams.get` + validate + fallback sequences into a declarative schema map.
- Keep money math in integer cents; never introduce floats or client FX conversion.
- Preserve behavior: simplification must be proven by existing tests passing (add a characterization test first if coverage is missing).

---

## 4. Performance & Bundler Checklist (Vite 8 + `@tailwindcss/vite`)

1. **Measure before and after.** `pnpm --filter @minieshop/storefront build`, then report raw + gzip sizes of `dist/assets/*.js` (Node `zlib.gzipSync`). Baseline (2026-11-29): main `188.82 kB` gzip, `SearchResultsPage` `50.54 kB` gzip.
2. **Route-level splitting:** `react-instantsearch` must live only in the lazy `/search` chunk (`ADR-0019`); verify with marker search in `dist/assets/index-*.js` and the `metrics` suite.
3. **Barrel hygiene:** storefront must import client schemas from `@minieshop/contracts/<domain>/client` subpaths, types via `import type`, and UI primitives from `@luiquecruz/ui/<primitive>` subpaths when tree-shaking matters.
4. **Dead code & duplicates:** check for two copies of the same library (e.g. `zod` classic + `zod/mini`), DEV-only modules (`ApiDebugFab`, chaos headers) leaking into production (`import.meta.env.DEV` guards).
5. **Rendering:** stable list keys, no inline object/array props on hot paths when they break memoized children, `keepPreviousData` for filter transitions, cursor pagination with `useInfiniteQuery`.
6. **Core Web Vitals:** `CLS = 0` for lazy recommendation sections (reserved space), LCP image strategy for PDP/PLP (`fetchpriority`, dimensions from `ImageDTO`), INP for combobox and filters. Use the `debug-optimize-lcp` and `chrome-devtools` skills for traces.
7. **Network:** every async flow propagates `AbortSignal`; debounced fetches clean up timers; no request waterfalls that could be parallelized; HTTP cache headers respected (`ETag`, public cache on catalog endpoints).

## 5. Runtime & In-Codebase Type-Check Checklist

- **Compile time:** `pnpm typecheck` (`0` errors); `packages/ui` also `test:types:compat` (TS `5.9.3` + `7.0.2`).
- **Runtime boundaries:** every external input is parsed with `safeParse` — API responses (`HttpClient` + client schemas), URL params (`catalogUrlParams`, `searchUrlParams`), `localStorage` (`cartStorage`, `currencyStorage`), env (`config/env.ts`).
- **Type derivation:** DTO types come from `@minieshop/contracts` (`z.infer`), never re-declared in the storefront.
- **Narrowing:** `unknown` + guards; no `as T` on untrusted data; no non-null assertions on data that can be absent.

## 6. API Integration Checklist (storefront ↔ `apps/api`)

Endpoints consumed via `HttpProductRepository` + `HttpClient`:
`GET /products`, `GET /products/:slug`, `GET /products/facets`, `GET /categories`, `GET /search`, `GET /search/suggest`, `GET /products/:slug/recommendations`, `GET /recommendations/cross-sell`, `POST /pricing/quote`, `GET|POST /favorites`, `DELETE /favorites/:id`, `GET /auth/csrf`.

- New endpoint → contract in `@minieshop/contracts` (server `.strict()` + client tolerant schema) → repository port method → `HttpProductRepository` + `MockProductRepository` → `productRepositoryContract.test.ts` → typed query key in `src/query/queryKeys.ts` → domain hook in `src/hooks/`.
- Pricing is server-authoritative (`ADR-0017`, `ADR-0018`): pass `?currency=`; format `MoneyDTO` at the UI edge only.
- State-changing requests go through `HttpClient` (CSRF bootstrap + single retry on `CSRF_INVALID`).
- Error UX distinguishes `ApiError` (status/code), `NetworkError` (timeout vs offline), `ContractViolationError` (schema drift), and aborts (silently ignored).

## 7. ADR vs Codebase Conformance Procedure

1. List ADRs touching the area (`docs/adr/README.md`; frontend-relevant: `0001`, `0005`, `0016`–`0021`, `0023`–`0026`).
2. For each decision, extract the testable claims (e.g. "InstantSearch only in `/search` chunk", "no client FX math", "single CSS entrypoint", "UI package has no `@minieshop/contracts` imports").
3. Verify each claim with evidence: `git grep`, build artifacts, lint config, tests.
4. Classify each claim: **Conforms**, **Drifted** (code diverged — fix code or propose an ADR status update), **Obsolete** (decision no longer serves the project — propose a superseding ADR), **Unverifiable** (add a guard: lint rule, test, or metric).
5. Never rewrite historical ADR bodies; propose a new sequential ADR or a status-header update only.
6. Also challenge the ADR itself: does the cost of the decision still pay off at the current project size? Report trade-offs, not just compliance.

## 8. Architecture Re-validation Scope (full audit mode)

Walk the storefront layers in dependency order and report per layer:
`domain/` → `infrastructure/` → `context/` → `query/` → `store/` → `hooks/` → `components/` → `layouts/` → `pages/` → `App.tsx`/`main.tsx`; then `packages/ui` (tokens, primitives, RSC `"use client"` boundaries, Storybook coverage) and `packages/contracts/*/client.ts`.

For each layer: boundary violations, pattern inventory vs `docs/design-patterns.md`, docs drift vs `docs/{components,hooks,store,services,utils,features}.md`, over-engineering flags, test quality, and simplification opportunities.

## 9. Empirical Verification with Playwright, Requests & Logs

Do not guess runtime behavior when the live stack (`http://localhost:5199` and `http://localhost:3001`) or built bundle can be observed directly:

1. **Inline Playwright probes (zero repo clutter):** Run headless Chromium via `node --input-type=module -e "..."` from `apps/storefront` (where `playwright` is installed) or run `pnpm --filter @minieshop/storefront metrics`.
2. **Requests & responses:** Attach `page.on('request', ...)` and `page.on('response', ...)` to inspect actual endpoints, query params, status codes, `x-request-id`, `x-csrf-token`, `etag`/`cache-control`, and transferred payload sizes.
3. **Browser logs & errors:** Attach `page.on('console', ...)` and `page.on('pageerror', ...)` to verify how `ContractViolationError`, `ApiError`, or `NetworkError` currently log and render in the UI.
4. **In-memory contract/fault simulation:** Use `page.route(...)` to simulate malformed API payloads, `400 VALIDATION_ERROR`, or `503` chaos responses without editing source files, and observe the exact console output and fallback UI.
5. **Read-only backend log correlation:** Correlate `x-request-id` from browser responses against read-only API container logs (`docker logs --tail 100 minieshop-api-1`) to verify whether 400 validation errors, 500 contract failures, or invalid query params are trace-logged cleanly without leaking secrets.

