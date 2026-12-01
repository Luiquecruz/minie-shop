# Testing Best Practices — Frontend Engineer Reference

> **Source:** Distilled and mapped to this monorepo from *JavaScript & Node.js Testing Best Practices* by Yoni Goldberg (PT-BR fork: <https://github.com/Luiquecruz/javascript-testing-best-practices/blob/master/readme-pt-br.md>, licensed CC BY-SA 4.0). This file is an English adaptation (project Strict English Policy); consult the upstream guide for the full rationale and long-form examples.
>
> **Project test stack:** Vitest `^5` + jsdom + Testing Library (`@testing-library/react`, `user-event`, `jest-dom`) + `vitest-axe` (`apps/storefront`); Vitest unit + Storybook 10 `addon-vitest` (Playwright Chromium, dual-theme `addon-a11y`) + pinned Linux Docker visual snapshots (`packages/ui`); `node:test` via `tsx` (`packages/contracts`); Playwright `metrics` suite against the live stack (`apps/storefront/scripts/metrics`).

---

## Section 0 — The Golden Rule: Design for Lean Tests

Test code is not production code. It must be **short, flat, abstraction-free, and readable at a glance**. A reviewer should understand a test's intent in seconds ("System 1" thinking), not decode it ("System 2").

- Prefer duplication over clever helpers inside tests. A helper is only acceptable when it removes noise without hiding the behavior under test (e.g. `renderWithProviders`, typed fixture builders).
- Test only what carries risk. It is acceptable to drop low-value tests to keep the suite fast and trustworthy.
- Every rule below derives from this one. When a rule conflicts with readability, readability wins.

**Review signal (reject or simplify):** test files with custom mini-frameworks, deep `beforeEach` chains, shared mutable state, loops generating assertions that hide which case failed, or mocks that re-implement production logic.

---

## Section 1 — Test Anatomy

| # | Practice | Project mapping |
| :--- | :--- | :--- |
| 1.1 | **Three-part test names:** *unit under test*, *scenario*, *expected result*. | `describe('CartPage')` → `it('when a promo code is invalid, shows an inline error and keeps the subtotal unchanged')`. |
| 1.2 | **AAA structure:** Arrange, Act, Assert separated by blank lines. | Arrange fixtures/providers → Act with `user-event` → Assert with `screen` queries + `expect`. |
| 1.3 | **BDD/product-language assertions:** `expect(x).toEqual(...)`, `toBeInTheDocument()`, `toHaveAccessibleName()` over manual loops and `if` branches. | Use `jest-dom` matchers; never `expect(cond).toBe(true)` when a semantic matcher exists. |
| 1.4 | **Black-box testing:** test public behavior only. | Test hooks via their consumers or `renderHook`; test slices via dispatched actions + selectors; never assert private helpers, internal state shape, or call order unless it is the contract. |
| 1.5 | **Right test doubles:** prefer stubs and spies over mocks that assert internals. | Use `MockProductRepository` (contract-aligned via `productRepositoryContract.test.ts`) or an injected `fetchFn` for `HttpClient`; avoid `vi.mock` of internal modules. |
| 1.6 | **Realistic input data**, not `foo`/`bar`. | Use `apps/storefront/src/test/fixtures` (real slugs, UUIDs, integer-cent `MoneyDTO`, BRL/USD/EUR). Edge cases: `0` cents, max quantity = stock, unicode names (`Áudio`). |
| 1.7 | **Property-based testing** for combinatorial inputs. | Candidates: `catalogUrlParams` parse/serialize round-trip, `formatMoney`, Zod schema boundaries. Requires an ADR before adding `fast-check`. |
| 1.8 | **Only short, inline snapshots.** | Prefer explicit assertions; if used, `toMatchInlineSnapshot` for small outputs. Visual regression belongs to `packages/ui` Docker snapshots, not DOM snapshots. |
| 1.9 | **No global fixtures/seeds; per-test data.** | Each test builds its own store via `createAppStore()`, its own `QueryClient` (retries off), and isolates `localStorage`, `document.documentElement.dataset.theme`, and fake timers (`.agent/rules/testing.md` §3). |
| 1.10 | **Expect errors, don't catch them.** | `await expect(promise).rejects.toBeInstanceOf(ContractViolationError)`; `expect(() => fn()).toThrow(...)`; never `try/catch` + `expect` in tests. |
| 1.11 | **Tag tests** for fast vs slow runs. | Unit/component (Vitest) vs live-stack (`metrics`, `test:integration`, `test:storybook`, `test:visual`). Keep the fast lane fast. |
| 1.12 | **General hygiene:** one behavior per test, see each test fail once (red-green-refactor), write a failing regression test before fixing a bug, no environment coupling (paths, OS, locale, timezone). | Pin locale/timezone-sensitive formatting (`Intl.NumberFormat`) in assertions or fixtures. |

---

## Section 3 — Frontend Testing (primary section for this agent)

| # | Practice | Project mapping |
| :--- | :--- | :--- |
| 3.1 | **Separate UI from functionality.** Test pure logic without rendering when the logic is not visual. | `utils/` (`money.ts`, `catalogUrlParams.ts`), `store/selectors`, `store/slices` (pure reducers), `infrastructure/repositories/queryStrings.ts` → plain unit tests. Components → behavior tests. |
| 3.2 | **Query by stable, user-facing attributes.** | Priority: `getByRole` (+ `name`) → `getByLabelText` → `getByText` → `getByTestId` (last resort). Never query by Tailwind classes, DOM structure, or component internals. Role queries double as accessibility assertions. |
| 3.3 | **Test realistic, fully rendered components** (avoid shallow rendering). | Mount pages inside `RootLayout` with real providers (`I18nProvider`, Redux store, `QueryClientProvider`, `ProductRepositoryProvider` with `MockProductRepository`, `MemoryRouter`) to catch landmark/heading regressions and `vitest-axe` violations. |
| 3.4 | **Never sleep; use framework async support.** | `await screen.findBy...`, `waitFor`, `vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync()` for the 200ms `SearchBar` debounce and stock validation debounce. No `setTimeout` waits. |
| 3.5 | **Watch how content is served over the network** (bundle size, lazy chunks, caching). | `pnpm --filter @minieshop/storefront build` + inspect `dist/assets` gzip sizes; `metrics` verifies InstantSearch stays out of the main bundle and `CLS = 0`. |
| 3.6 | **Stub flaky/slow resources such as backend APIs.** | Component tests never hit the network: inject `MockProductRepository` or a stubbed `fetchFn`. Assert `AbortSignal` propagation and `ContractViolationError` paths by returning malformed payloads. |
| 3.7 | **Very few end-to-end tests covering the whole system.** | The Playwright `metrics` suite is the E2E layer; keep it small and focused on cross-system guarantees (bundle split, optimistic favorites, chaos recovery, CLS). |
| 3.8 | **Reuse login credentials in E2E.** | When authenticated flows reach the storefront, authenticate once per worker (storage state), not per test. |
| 3.9 | **E2E smoke test that walks the site map.** | Candidate: `/`, `/:category/:slug`, `/search?q=`, `/cart`, `*` (404) asserting zero console/page errors and a single `<main>`. |
| 3.10 | **Expose tests as living documentation.** | Storybook stories in `packages/ui` are the component catalog; story-driven tests (`addon-vitest`) keep docs and tests in sync. |
| 3.11 | **Detect visual issues with automated tools.** | `pnpm test:visual` (pinned Linux Playwright Docker image) for `packages/ui`; dual-theme Light/Dark `addon-a11y` for contrast regressions. |

---

## Section 4 — Measuring Test Effectiveness

| # | Practice | Project mapping |
| :--- | :--- | :--- |
| 4.1 | **~80% coverage is a confidence heuristic, not a goal.** | Coverage is not currently gated; if introduced, gate per-package and justify in an ADR. Never write assertion-free tests to inflate coverage. |
| 4.2 | **Inspect coverage reports for untested branches and oddities.** | Focus on error paths: `HttpClient` CSRF retry, timeout vs abort, contract violations, `ErrorBoundary` reset, persistence `try/catch` guards. |
| 4.3 | **Mutation testing measures real logic coverage.** | Candidate tool (Stryker) for `money.ts`, selectors, and URL param parsing. Requires an ADR. |
| 4.4 | **Lint test code.** | Oxlint already runs over test files; flag `.only`, `.skip` without reason, assertion-free tests, and floating promises. |

---

## Section 5 — CI & Other Quality Measures (frontend-relevant subset)

- **5.1 Rich linters, fail the build on lint issues:** `pnpm lint` must report `0` warnings and `0` errors.
- **5.2 Short local feedback loop:** `pnpm typecheck && pnpm lint && pnpm test` before any review request; `pnpm build` and `pnpm audit --audit-level=high` before commit approval.
- **5.4 Parallelize:** Vitest workers are capped at `maxWorkers: 4` in `apps/storefront/vitest.config.ts` to avoid jsdom/Profiler timing flakes; do not raise without evidence.
- **5.6 Inspect vulnerable dependencies:** `pnpm audit --audit-level=high` is a blocking gate.
- **5.9 Build matrix:** `packages/ui` declarations are verified against TypeScript `5.9.3` and `7.0.2` (`test:types:compat`).

---

## Frontend Test Review Checklist (use in every review)

1. Does each test name state unit, scenario, and expected outcome?
2. Is the test flat and readable without jumping to helpers?
3. Does it assert user-observable behavior (roles, names, text, URL, a11y) instead of internals?
4. Are queries role/label-first? Any `getByTestId` justified?
5. In unit and component tests, are network calls stubbed via the repository port or `fetchFn` (never hitting real APIs), keeping live network calls strictly for live-stack E2E/metrics runs?
6. Are timers/debounces controlled with fake timers, never real sleeps?
7. Is state (store, `QueryClient`, `localStorage`, theme attribute) isolated per test?
8. Are error and abort paths covered with `rejects`/`toThrow`, not `try/catch`?
9. Does the page-level test include a `vitest-axe` assertion inside `RootLayout`?
10. Is the test redundant with a lower, cheaper layer? If yes, delete or downgrade it.
