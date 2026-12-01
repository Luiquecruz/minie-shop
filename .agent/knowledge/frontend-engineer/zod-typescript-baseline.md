# Zod 4 & TypeScript Knowledge Base — Frontend Engineer Reference

> **Status:** Baseline audit captured on 2026-11-30 (pre-SDD). Findings marked **Open** are not yet implemented; re-verify against the current code before acting, because the codebase may have moved on.
> **Baseline:** `zod 4.6.7` (contracts, api, storefront), TypeScript `5.9.3` (Node packages) and `7.0.2` (storefront, ui).

---

## 1. Zod 4 Quick Reference (verified against `zod@4.6.7` runtime exports + zod.dev via Context7)

| Topic | Zod 4 classic (`zod`) | Zod Mini (`zod/mini`) | Project rule |
| :--- | :--- | :--- | :--- |
| String formats | `z.email()`, `z.uuid()`, `z.url()`, `z.iso.datetime()` | Same | Replace deprecated `z.string().url()/.uuid()/.email()/.datetime()`. To keep `.trim()`, use `z.string().trim().pipe(z.url())`. |
| Objects | `z.strictObject({})`; `z.object({})` strips unknown keys by default | Same | Server contracts: `z.strictObject`. Client contracts: `z.object` (tolerant). |
| Checks / wrappers | `.min(1)`, `.optional()` | `.check(z.minLength(1))`, `z.optional(s)` | Mini is functional and tree-shakeable. |
| Locale | `en` loaded automatically | **None** (`"Invalid input"` until `z.config(en())`) | Critical if Mini is adopted in the storefront. |
| String booleans | `z.stringbool(opts?)` | Same | Never `z.coerce.boolean()` (`"false"` → `true`). |
| Error customization | `{ error: '...' }` | Same | `message`, `required_error`, `invalid_type_error`, `errorMap` are deprecated/removed. |
| Error formatting | `z.prettifyError`, `z.flattenError`, `z.treeifyError` | Same (top-level) | `.format()`, `.flatten()`, `z.formatError()` are deprecated. |
| Type extraction | `z.infer` (= `z.output`), `z.input`, `z.toZod<T>()(schema)` | Same | Use `z.input` when transforms/defaults make input differ from output. |
| Security | `reportInput` defaults to `false` | Same | `reportInput: true` is forbidden in production. |

**Bundle facts (zod.dev):** `z.boolean().parse()` — 2.12 kB gzip (Mini) vs 5.91 kB (classic); 3-key object — 4.0 kB vs 13.1 kB. Official guidance: classic Zod for most use cases; Mini only under strict client bundle budgets.

**Storefront bundle baseline (2026-11-29 build):** main chunk `636.26 kB` raw / `188.82 kB` gzip; lazy `SearchResultsPage` `182.44 kB` / `50.54 kB` gzip.

---

## 2. Audit Findings (Open unless stated)

### 2.1 `zod/mini` evaluation
- **Trap:** `@minieshop/contracts/*/client.ts` imports classic `zod` and re-imports runtime schemas from `./public.js` / `../errors.js`. Migrating only storefront files to Mini would ship **both** runtimes and grow the bundle.
- **Leak:** `apps/storefront/src/utils/catalogUrlParams.ts` imports `productSortSchema` from the root barrel `@minieshop/contracts` instead of a client subpath.
- **Recommendation:** Stage 1 — stay on classic, fix the barrel import, migrate deprecated formats. Stage 2 (only with an ADR and a JS budget) — extract `as const` primitives into a zod-free module, rewrite client schemas + storefront in Mini, block `from 'zod'` in storefront via Oxlint, load `en()` conditionally.
- `HttpClient` already depends on a structural `SafeParseSchema<T>` interface, which keeps it runtime-agnostic.

### 2.2 Error pretty-print & observability
- Manual issue-string building in `apps/api/src/config/env.ts`, `apps/storefront/src/config/env.ts`, `apps/api/src/common/parse-response.ts` → use `z.prettifyError`.
- `GlobalExceptionFilter` returns `400 VALIDATION_ERROR` but does **not log** validation failures → log `z.flattenError` + `requestId` + route (pretty output only in dev).
- `HttpClient` logs raw `ZodIssue[]` on `ContractViolationError` → pretty output in DEV, keep structured issues on the error object.
- `staff-create.ts` CLI uses `.parse()` → `safeParse` + `z.prettifyError`.
- Duplicate helpers: `zodErrorToDetails` (`errors.ts`) vs `extractZodDetails` (`global-exception.filter.ts`).
- The HTTP wire contract `ApiErrorResponse.error.details: { path, message }[]` must remain unchanged.

### 2.3 `z.stringbool()` candidates
- `apps/api/src/config/env.ts` `booleanEnvSchema` (`COOKIE_SECURE`, `TRUST_PROXY`, `CHAOS_ENABLED`) → `z.stringbool().default(false)` (high value).
- Query flags `inStock` (search), `includeOutOfStock` (recommendations), `inStock`/boolean `attr.*` (catalog-query) → strict variant `z.stringbool({ truthy: ['true'], falsy: ['false'], case: 'sensitive' })` to preserve current `400` behavior; extract one shared helper.
- `apps/storefront/src/utils/catalogUrlParams.ts` `inStock` → optional; current ternary is already clean.
- No `z.coerce.boolean()` exists in the repo.

### 2.4 `z.infer` redundancy & trade-offs
- `packages/contracts/src/*/client.ts` hand-duplicates ~46 schemas with `: z.ZodType<DTO>` annotations (erases `ZodObject`, blocks `.pick/.omit/.shape`, allows silent drift). Options: shared raw shapes (`z.strictObject(shape)` vs `z.object(shape)`) on classic, or `z.toZod<DTO>()` / compile-time parity tests if client moves to Mini.
- Manual interfaces duplicating schemas: `DecodedCursor` (`catalog-query.ts`), `DecodedAuditCursor` (`audit.service.ts`), storefront `ShippingMethodId` duplicating contracts `ShippingMethodCode`, `isValidCartItem` (47 lines of manual guards) in `cartStorage.ts`.
- `z.input` is unused; distinguish input vs output for schemas with transforms/defaults/coercion.
- Do **not** turn pure UI/Redux types (`StockWarningsMap`, `AddToCartPayload`, component props) into schemas. Prefer `{ ...a.shape, ...b.shape }` over long `.extend()` chains for `.d.ts` size.

### 2.5 `.parse()` vs `.safeParse()`
- Storefront: 100% `safeParse` (good).
- API: 25 `.parse()` vs 6 `.safeParse()` plus 7 `JSON.parse(...) as T` with no runtime validation.
  - Highest priority: `audit.service.ts` cursor (user input) and `meilisearch.adapter.ts` (external service).
  - `decodeCursor` wraps `.parse()` in `try/catch` (exceptions as control flow).
  - `GlobalExceptionFilter` uses `apiErrorResponseSchema.parse` inside the error path.
  - 20 controller `.parse()` calls rely on the global filter; consider a `parseInput(schema, data, { label })` helper.
- Rule: `safeParse` at untrusted boundaries (HTTP input, external services, storage, URL params, env); `parse` only for internal invariants where failure is a bug.

### 2.6 Remaining Zod 3 idioms in a Zod 4 codebase
- 58 deprecated string-format methods (46 contracts, 11 api, 1 storefront).
- 111 `.strict()`/`.strip()` calls (→ `z.strictObject` / plain `z.object`).
- 5 `{ message }` options in `.refine()` (→ `{ error }`).

---

## 3. TypeScript Practices Baseline

| Check | Status |
| :--- | :--- |
| `strict: true` everywhere | OK |
| `noUncheckedIndexedAccess` | **Disabled in `apps/storefront/tsconfig.json`** (enabled elsewhere). Dry run: 32 production errors in 7 files (8 in frozen `cartSlice.ts`) + 244 in tests. |
| `isolatedModules` | Web presets only; candidate for base. |
| `verbatimModuleSyntax` | Not enabled; recommended (forces `import type`, prevents accidental runtime schema imports). |
| `exactOptionalPropertyTypes` | Not enabled; evaluate carefully (interacts with Zod `.optional()`). |
| Explicit `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable` in production code | **0** (excellent) |
| `JSON.parse(...) as T` | 7 backend sites bypass `unknown` narrowing. Gold standard: `JSON.parse(text) as unknown` + `safeParse` (`httpClient.ts`). |
| Double cast `as unknown as T` | `apps/api/src/common/logger.ts` |
| Non-null assertion | `catalog-query.ts` (`rangeMatch[1]!`) |
| Inferable annotations | e.g. `inStock: boolean = true` (`cartSlice.ts`), redundant `as SupportedCurrency` (`search.controller.ts`). |
| Lint gaps | Oxlint lacks `typescript/no-inferrable-types`, `consistent-type-imports`, `no-non-null-assertion`, `ban-ts-comment`. ESLint base uses `recommended` only (no type-aware `no-unsafe-*`). |

**Inference policy:** infer locals, callbacks, obvious defaults, and schema-derived types; keep explicit types at public boundaries (exported functions/hooks, repository ports, component props, `packages/*` declarations) for API stability and TS 7 / `isolatedDeclarations` readiness.

---

## 4. Proposed Slices (pending SDD)
1. Zod error observability & pretty print (API + storefront + CLI).
2. Zod 4 modernization & contract de-duplication.
3. `.parse()` → `.safeParse()` boundaries and safe `JSON.parse`.
4. TypeScript & lint hardening (`noUncheckedIndexedAccess` in storefront, `verbatimModuleSyntax`, Oxlint/ESLint rules).
5. Optional, ADR-gated: `zod/mini` client bundle migration with before/after measurement.

**Open decisions:** Mini Stage 1 vs 2; contract de-duplication strategy; strictness of query `stringbool`; type-only narrowing inside frozen `cartSlice.ts`.
