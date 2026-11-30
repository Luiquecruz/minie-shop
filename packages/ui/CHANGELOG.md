# @luiquecruz/ui

## 0.1.1

### Patch Changes

- 1e41808: Align package scope to `@luiquecruz/ui` for GitHub Packages (`https://npm.pkg.github.com`) and enable automated Changesets SemVer releases with cross-TypeScript (`5.9.3` & `7.0.2`) consumer type validation.

## 0.1.0

### Minor Changes

- Initial standalone, app-agnostic, RSC-ready Design System package (`@luiquecruz/ui`) published to GitHub Packages (`https://npm.pkg.github.com`):
  - React-free `@luiquecruz/ui/tokens` subpath exporting 2-tier CSS-first `light-dark()` semantic tokens (`Baseline 2024+`), `@luiquecruz/ui/styles.css` Tailwind v4 `@source` preset, and `cn()`.
  - 11 Server-safe core primitives (`Alert`, `Badge`, `Button`, `Card`, `Container`, `Field` & `Input`, `IconButton`, `Select`, `Skeleton`, `Spinner`, `VisuallyHidden`) with explicit `render`-prop polymorphism and zero `"use client"` directives.
  - 6 interactive WAI-ARIA APG client primitives (`Dialog`, `Drawer`, `Tabs`, `Dropdown`, `Combobox` + `useCombobox`, `Carousel`) with per-module `"use client"` preservation.
  - Storybook 10 + `@storybook/addon-mcp` (`componentsManifest`), dual-theme Light/Dark Playwright Chromium `addon-a11y` tests, and deterministic Linux Docker visual regression baselines.
