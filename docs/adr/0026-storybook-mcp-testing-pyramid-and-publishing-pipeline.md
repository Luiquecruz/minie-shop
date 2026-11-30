# ADR-0026: Storybook 10 + MCP, 3-Layer Testing Pyramid & Visual Snapshot Pipeline (`@minieshop/ui`)

- **Status:** Accepted
- **Date:** 2026-11-28
- **Deciders:** Engineering / Architecture (Phase 8 — Design System)
- **Related ADRs:** [`ADR-0016`](./0016-monorepo-pnpm-workspaces-turborepo.md), [`ADR-0023`](./0023-monorepo-package-boundaries-stack-typescript-and-contracts.md), [`ADR-0024`](./0024-tailwind-v4-semantic-tokens-and-theme-activation.md), [`ADR-0025`](./0025-design-system-package-architecture-and-rsc-contract.md)

---

## Context

With `@minieshop/ui` (`packages/ui`) established as an unbundled ESM package shipping two-tier `light-dark()` semantic tokens (`ADR-0025`), Phase 8 requires an interactive living workshop, machine-readable component discovery for AI agents and developers, and an automated quality pyramid that catches real-browser contrast regressions, keyboard accessibility bugs, and cross-OS visual drift before introducing core and interactive WAI-ARIA APG primitives in Slices 3–4.

Two key technical constraints also shaped the setup:
1. `packages/ui` compiles with stack-pinned `typescript 7.0.2` (native Go compiler), whose runtime does not expose the legacy JavaScript `ts.sys` Compiler API expected by `react-docgen-typescript`.
2. macOS and Linux render fonts and subpixel antialiasing differently, making locally committed macOS screenshots fail deterministically on Ubuntu GitHub Actions runners.

## Decision

1. **Colocated Storybook 10 + `@storybook/addon-mcp` (`D-07`):**
   - Configure Storybook 10 (`@storybook/react-vite` + `@tailwindcss/vite`) inside `packages/ui/.storybook/`, strictly scoped to `@minieshop/ui` tokens and primitives (zero app provider mocks, excluded from the published tarball via `files: ["dist"]`).
   - Enable `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-vitest`, and `@storybook/addon-mcp` with `features.componentsManifest: true` (exposing local `/mcp` and static `storybook-static/manifests/components.json`).
   - Use Storybook 10's AST-based `react-docgen` (`typescript.reactDocgen: 'react-docgen'`) so TypeScript prop types and JSDoc descriptions extract cleanly under TypeScript `7.0.2` with zero legacy TS compiler API failures.
   - Provide a global `theme` toolbar switcher (`light` | `dark`) in `.storybook/preview.tsx` applying `html[data-theme]` and `color-scheme` synchronously.
2. **Three-Layer Testing Pyramid (`D-09`):**
   - **Layer 1 (Static & Fast Unit):** Oxlint (`jsx-a11y`, `import/no-cycle`, app-agnostic & React-free `./tokens` boundaries) + Vitest Node unit suite (`pnpm --filter @minieshop/ui test` -> `--project unit`).
   - **Layer 2 (Real-Browser Interaction & Dual-Theme A11y):** `@storybook/addon-vitest` running in headless Playwright Chromium via two Vitest browser projects (`storybook-light` and `storybook-dark`, pinning `initialGlobals: { theme: 'light' | 'dark' }`) with `@storybook/addon-a11y` configured to `a11y.test = 'error'`, validating real computed WCAG 2.1 AA contrast and DOM accessibility in both themes (`pnpm --filter @minieshop/ui test:storybook`).
   - **Layer 3 (Deterministic Linux Docker Visual Snapshots):** `@playwright/test` (`visual/**/*.visual.spec.ts`) capturing Light and Dark full-page snapshots against `storybook-static` with `reducedMotion: 'reduce'`, fixed `1280×900` viewport, OS-agnostic filenames (`visual/__snapshots__/{arg}.png`), and `maxDiffPixelRatio: 0.005`. Both local `test:visual` / `test:visual:update` and Ubuntu CI execute inside the pinned Linux Playwright container `mcr.microsoft.com/playwright:v1.65.1-noble` (`--platform linux/amd64`) so baselines match byte-for-byte across macOS and CI without paid SaaS tooling.
3. **Dedicated UI CI Pipeline & Publishing Foundation (`D-08`):**
   - Add `.github/workflows/ui.yml` (`node24` actions, `timeout-minutes: 15`) running `lint`, `typecheck`, `build`, `lint:pkg` (`publint --strict`), `test`, `test:storybook` (Playwright Chromium + dual-theme `addon-a11y`), `build-storybook` (verifying `manifests/components.json`), `test:visual` (inside `mcr.microsoft.com/playwright:v1.65.1-noble`), and `pnpm audit --audit-level=high`.
   - Defer Changesets release automation and live registry publishing to Slice 6 once registry scope alignment is finalized.

## Consequences

### Positive
- Every future primitive story automatically gains dual-theme Light & Dark real-browser `axe-core` contrast verification with zero extra boilerplate.
- AI agents and developers can discover every component's props, unions, JSDoc, and usage snippets via `/mcp` and `manifests/components.json`.
- Pinned Linux Docker visual snapshots eliminate macOS-vs-Ubuntu font rendering flakiness at zero SaaS cost.
- `files: ["dist"]` and `publint --strict` guarantee `.storybook/`, `storybook-static/`, `visual/`, and `*.stories.*` never leak into consumer tarballs.

### Trade-offs
- Updating or verifying visual snapshots locally on macOS/Windows requires Docker Desktop (or Colima) running locally to invoke `mcr.microsoft.com/playwright:v1.65.1-noble`.
- `react-docgen` parses single-file component prop definitions cleanly but requires keeping public prop interfaces readable in the component file (already our project standard).

## Slice 6 Addendum — GitHub Packages Scope & Changesets Release Pipeline (2026-11-29)

- **Resolved Registry Scope:** Aligned `packages/ui` to **`@luiquecruz/ui`** with `publishConfig.registry: "https://npm.pkg.github.com"` and `repository.url: "git+https://github.com/Luiquecruz/minie-shop.git"` so automated publishing uses GitHub Actions' built-in `GITHUB_TOKEN` with zero external registry secrets.
- **Changesets SemVer Automation:** Added `@changesets/cli` (`.changeset/config.json` ignoring private `@minieshop/*` workspace packages), `packages/ui/CHANGELOG.md`, `packages/ui/README.md`, and `.github/workflows/release-ui.yml` (`changesets/action@v1` opening **Version Packages** PRs and publishing `@luiquecruz/ui` to GitHub Packages on merge).
- **Cross-TypeScript Consumer Verification:** Added `packages/ui/scripts/check-consumer-types.mjs` (`pnpm --filter @luiquecruz/ui test:types:compat`), verifying compiled `dist/**/*.d.ts` exports against both `TypeScript 5.9.3` and `TypeScript 7.0.2` under both `NodeNext` and `Bundler` module resolution modes in CI (`ui.yml` and `release-ui.yml`).
