# SDD-0007: Zod 4 Modernization, Error Observability & TypeScript Hardening

- **Status:** Implemented
- **Phase:** Post-Phase 8 Hardening (`refactor/zod-v4-and-typescript-hardening`)
- **Author:** Main Agent + `frontend-engineer`
- **Date:** 2026-11-30
- **Related ADRs:** `docs/adr/0017-camada-dados-storefront-repositorio-cursor-rotas.md`, `docs/adr/0023-monorepo-package-boundaries-stack-typescript-and-contracts.md`, `docs/adr/0026-storybook-mcp-testing-pyramid-and-publishing-pipeline.md`

---

## 1. Problem Statement & Goal

Runtime validation (`zod@4.6.7`) and strict TypeScript (`5.9.3` Node / `7.0.2` Web) are core safety pillars across `packages/contracts`, `apps/api`, and `apps/storefront`. A full codebase and empirical audit (Playwright, bundle inspection, Docker API logs, and `tsc` dry-runs) uncovered four structural gaps:

1. **Client bundle leakage:** `@minieshop/contracts/*/client.ts` imports runtime values from server modules (`public.ts`, `errors.ts`), and `apps/storefront` imports runtime constants/schemas (`MAX_PRICING_QUOTE_PRODUCT_IDS`, `productSortSchema`) from the root `@minieshop/contracts` barrel. Empirically, server-only identity validation strings (`"CEP must contain exactly 8 digits"`, `"Invalid email address"`) are bundled into `apps/storefront/dist/assets/index-*.js` (`636.26 kB` raw / `188.82 kB` gzip baseline).
2. **Opaque validation diagnostics:** `GlobalExceptionFilter` emits zero Pino logs on `400 VALIDATION_ERROR`; `HttpClient` logs collapsed `issues: Array(N)` in all builds instead of readable DEV diagnostics; `env.ts` and `parseOutput` format issues manually instead of using Zod 4's `z.prettifyError()` / `z.flattenError()`.
3. **Deprecated Zod 3 idioms & boundary gaps:** 58 v3 format methods (`z.string().url()/.uuid()/.email()/.datetime()`), 37 `: z.ZodType<DTO>` annotations erasing concrete `ZodObject` types in `client.ts`, 7 `JSON.parse(...) as T` assertions lacking runtime validation (including `audit.service.ts` HTTP cursor and `meilisearch.adapter.ts` external search responses), `try/catch` around `.parse()` in `decodeCursor`, and manual boolean env/query parsing instead of `z.stringbool()`.
4. **TypeScript & linter gaps:** `apps/storefront/tsconfig.json` disables `noUncheckedIndexedAccess: true` (32 production errors in 7 files, including 8 in frozen `cartSlice.ts`); `verbatimModuleSyntax` is off despite passing with 0 errors across all packages; Oxlint and ESLint lack `no-inferrable-types`, `consistent-type-imports`, `no-non-null-assertion`, `ban-ts-comment`, and a storefront ban on root `@minieshop/contracts` runtime/barrel imports.

**Goal:** Harden Zod 4 usage, error observability, contract subpath isolation, and TypeScript strictness across the monorepo without breaking wire HTTP contracts, altering `cartSlice` business logic, or prematurely adopting `zod/mini` before measuring Stage 1 bundle savings.

---

## 2. Scope

### In Scope
- **Stage 1 Bundle & Contract Isolation (`packages/contracts`, `apps/storefront`):**
  - Extract Zod-free `as const` tuples and constants into `packages/contracts/src/primitives.ts` (`./primitives` subpath export).
  - Break all `client.ts -> public.ts` / `errors.ts` runtime dependencies; keep `public.ts` and `client.ts` separate, remove redundant `.strip()`, and replace `: z.ZodType<DTO>` with `z.toZod<DTO>()(...)` (plus `contracts.test.ts` compile-time/runtime parity tests).
  - Export `PricingQuoteRequestInput = z.input<typeof pricingQuoteRequestSchema>` (and input aliases where `.default()`/`.transform()` diverge) and `clientProductSortSchema` in `@minieshop/contracts/catalog/client`.
  - Remove all storefront imports from the root `@minieshop/contracts` barrel and block it in `apps/storefront/.oxlintrc.json`.
  - Measure `apps/storefront` `dist/assets/*.js` gzip delta after Stage 1 (explicitly keeping `zod/mini` open as a reversible Stage 2 if a future JS budget requires it).
- **Zod 4 Idioms & `z.stringbool()` (`packages/contracts`, `apps/api`, `apps/storefront`):**
  - Migrate deprecated v3 string format methods to top-level `z.url()`, `z.uuid()`, `z.email()`, `z.iso.datetime()` (using `.pipe(z.url(...))` after `.trim()` where whitespace trimming is required, preserving `http://localhost` support).
  - Replace `.object({...}).strict()` with `z.strictObject({...})` and `{ message: ... }` with `{ error: ... }`.
  - Adopt standard `z.stringbool()` (case-insensitive `true`/`false`/`1`/`0`/`yes`/`no`/`on`/`off`) in `apps/api/src/config/env.ts` (`z.stringbool().default(false)`) and a shared query boolean schema in `apps/api` (`search.controller.ts`, `recommendations.controller.ts`, `catalog-query.ts`), updating affected API tests.
- **Zod Error Observability (`apps/api`, `apps/storefront`):**
  - `apps/api`: `GlobalExceptionFilter` logs structured `z.flattenError(err)` + `requestId` + method/url at `warn` level on `400 VALIDATION_ERROR` (with `z.prettifyError` in non-production only), replaces `apiErrorResponseSchema.parse` with `.safeParse()` + safe fallback, and removes duplicate `extractZodDetails` vs `zodErrorToDetails`.
  - `apps/api`: Use `z.prettifyError` in `loadEnv`, `parseOutput` (`500` `internalMessage`), and `staff-create.ts` CLI; introduce a `parseInput` helper for controller boundaries.
  - `apps/storefront`: Widen `SafeParseSchema<T>` error typing to `z.core.$ZodError` (`zod/v4/core`, keeping `zod/mini` compatibility), log `z.prettifyError(parsed.error)` in `import.meta.env.DEV` only (logging `{ endpoint, issueCount }` in production), and use `z.prettifyError` in `parseStorefrontEnv`.
  - Enforce `reportInput: false` everywhere (never pass `reportInput: true`).
- **Safe Boundary Parsing & Simplification (`apps/api`, `apps/storefront`):**
  - Replace `JSON.parse(...) as T` with `JSON.parse(...) as unknown` + `.safeParse()` in `audit.service.ts` (`auditCursorSchema`), `meilisearch.adapter.ts`, `meilisearch-settings.ts`, CLI tools, and `seed.ts` (or typed Zod schemas).
  - Refactor `decodeCursor` (`catalog-query.ts`) from `try/catch` around `.parse()` to `.safeParse()`, and derive `DecodedCursor = z.infer<typeof cursorPayloadSchema>`.
  - Simplify `cartStorage.ts` (`isValidCartItem`, `isShippingMethodId`, `resolvePersistedCoupon`) with declarative Zod schemas; simplify `catalogUrlParams.ts` (`parseParam` helper, remove `as 'min' | 'max'`), `searchUrlParams.ts` (plain TS clamp), `types/cart.ts` (`ShippingMethodId = ShippingMethodCode`), `HttpClient` (`CsrfTokenResponseDTO`), RTK listener `withTypes<RootState>()`, `instantSearchAdapter.ts` (`Promise.withResolvers<void>()`), and `packages/ui/src/primitives/carousel/Carousel.tsx` (`instanceof Element`).
- **TypeScript & Linter Hardening (`packages/config`, `apps/api`, `apps/storefront`, `packages/ui`, `packages/contracts`, `packages/email`):**
  - Re-enable `noUncheckedIndexedAccess: true` in `apps/storefront/tsconfig.json`, including type-only narrowing in frozen `cartSlice.ts` (zero business-logic change, explicitly approved under SDD-0007) and fixing all storefront production + test diagnostics.
  - Enable `verbatimModuleSyntax: true` in `packages/config/tsconfig.web.json` and `packages/config/tsconfig.node.json` (verified against `packages/ui` `test:types:compat` on TS `5.9.3` and `7.0.2`).
  - Enable `no-inferrable-types`, `consistent-type-imports`, `no-non-null-assertion`, `ban-ts-comment` (`prefer-as-const` in Oxlint) across `packages/config/eslint.base.mjs`, `apps/storefront/.oxlintrc.json`, and `packages/ui/.oxlintrc.json`.

### Out of Scope
- Migrating `apps/storefront` or `packages/contracts/*/client.ts` to `zod/mini` (deferred to a potential Stage 2 ADR after measuring Stage 1 bundle results).
- Enabling type-checked ESLint `no-unsafe-*` rules in `apps/api` (evaluated separately if needed).
- Changing `cartSlice` business logic (cart calculations, shipping pricing, coupon rules, stock clamping).
- Modifying the HTTP `ApiErrorResponse` wire format (`{ error: { code, message, details?, requestId } }`).

---

## 3. Functional & Technical Requirements

1. **TR-1 (Zero Root-Barrel & Server-Schema Leakage):** `apps/storefront` must import DTO types and client schemas exclusively from `@minieshop/contracts/<domain>/client` or `@minieshop/contracts/primitives`. Built `apps/storefront/dist/assets/index-*.js` must not contain server-only `identity/public.ts` strings (e.g., `"CEP must contain exactly 8 digits"`).
2. **TR-2 (Client-Server Schema Parity):** Every exported schema in `packages/contracts/src/*/client.ts` must enforce exact compile-time type parity via `z.toZod<DTO>()(...)` (except where recursive `z.lazy` requires `z.ZodType<CategoryDTO>`) and strip unknown fields (Zod 4 `z.object` default).
3. **TR-3 (Observability Without Leaks):** API `400 VALIDATION_ERROR` responses retain `{ path, message }[]` `details` while emitting structured Pino `warn` logs (`requestId`, `method`, `url`, `z.flattenError`). Storefront `ContractViolationError` logs `z.prettifyError` in `DEV` and concise `{ endpoint, issueCount }` in production. `reportInput` remains `false`.
4. **TR-4 (Boundary Safety):** All untrusted JSON (`JSON.parse`), HTTP inputs, external search responses, env vars, URL params, and `localStorage` payloads use `.safeParse()`.
5. **TR-5 (Strict TypeScript Parity):** `noUncheckedIndexedAccess: true` and `verbatimModuleSyntax: true` pass across every workspace package (`TS 5.9.3` and `TS 7.0.2`), with `0` lint warnings/errors.

---

## 4. Ownership Split (per `AGENTS.md` Rule #9)

- **Main Agent:** `docs/sdd/0007-*.md`, `packages/config/**`, `packages/contracts/package.json`, `packages/contracts/src/{index,primitives,errors,health}.ts`, `packages/contracts/src/*/{public,admin}.ts`, `apps/api/**`.
- **`frontend-engineer` Subagent:** `packages/contracts/src/*/client.ts`, `apps/storefront/**`, `packages/ui/**`, `docs/{components,hooks,store,services,utils,features,design-patterns}.md` (frontend updates), and empirical Playwright + bundle verification.

---

## 5. Edge Cases & Guardrails

- **Frozen `cartSlice.ts`:** Only type-narrowing guards (`if (!existing) return state`, `if (!target) return state`, `const firstOption = ...`) are permitted; reducer semantics and persisted v2 storage schema remain backward-compatible.
- **`z.url()` vs `z.httpUrl()`:** `apps/storefront/src/config/env.ts` must continue accepting `http://localhost:3001` (`z.url()`, not `z.httpUrl()`).
- **NestJS DI + `verbatimModuleSyntax`:** Injectable service classes used in `@Inject(...)` constructors in `apps/api` must remain value imports.
- **`z.stringbool()` defaults:** Schema `.default(false)` takes a boolean (not `'false'`).

---

## 6. Acceptance Criteria

- [x] `@minieshop/contracts/primitives` exists without importing `zod`; `client.ts` files have zero runtime imports from `public.ts` or `errors.ts`.
- [x] `apps/storefront` has zero imports from root `@minieshop/contracts` (enforced by Oxlint) and `dist/assets/index-*.js` no longer bundles `identity/public.ts` strings; before/after gzip sizes recorded (`636.26 KiB` / `188.82 KiB` gzip -> `630.31 KiB` / `188.01 KiB` gzip; `194.20 kB` decimal gzip).
- [x] `GlobalExceptionFilter` logs `z.flattenError` with `requestId` on `400`; `HttpClient` logs `z.prettifyError` in `DEV` and concise summary in production (verified empirically via Playwright + Docker API logs).
- [x] `z.stringbool()` adopted in `apps/api/src/config/env.ts` and API query boolean parameters; all `JSON.parse(...) as T` untrusted boundaries replaced with `unknown` + `.safeParse()`.
- [x] `noUncheckedIndexedAccess: true` and `verbatimModuleSyntax: true` enabled and passing across all packages; Oxlint & ESLint rules active with `0` warnings and `0` errors.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm audit --audit-level=high`, `pnpm --filter @minieshop/contracts lint:pkg`, `pnpm --filter @luiquecruz/ui lint:pkg`, `pnpm --filter @luiquecruz/ui test:types:compat`, `pnpm --filter @minieshop/api test:integration` (16/16 non-Mailpit suites), `pnpm --filter @minieshop/storefront metrics`, and CodeRabbit CLI review pass.
- [x] `docs/design-patterns.md` and affected `docs/` inventories updated; `SDD-0007` marked `Implemented`.

---

## 7. Verification Plan

1. Run `pnpm --filter @minieshop/contracts build && pnpm --filter @minieshop/contracts lint:pkg && pnpm --filter @minieshop/contracts test`.
2. Run `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm audit --audit-level=high`.
3. Run `pnpm --filter @luiquecruz/ui test:types:compat`.
4. Measure `apps/storefront/dist/assets/*.js` raw + gzip sizes and verify zero `identity/public.ts` markers in main chunk.
5. Run Playwright verification (`pnpm --filter @minieshop/storefront metrics` + live probe on `http://localhost:5199` / `http://localhost:3001` verifying `ContractViolationError` pretty output in DEV and Pino `validation_failed` logs correlated by `x-request-id`).
6. Run `coderabbit review --agent --uncommitted --include-untracked` before requesting commit approval.
