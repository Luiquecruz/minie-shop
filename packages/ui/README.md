# `@luiquecruz/ui`

Standalone, app-agnostic, RSC-ready Design System tokens and accessible React 19 primitives built for **Progressive Minie Shop** and published to **GitHub Packages** (`https://npm.pkg.github.com`).

## Features

- **CSS-First `light-dark()` Semantic Tokens (`Baseline 2024+`):** Zero runtime JS theming overhead, driven by `html[data-theme="light" | "dark"]` and Tailwind CSS v4 (`@theme inline`).
- **React Server Components (RSC) Ready:** Unbundled NodeNext ESM build (`dist/`), zero top-level `"use client"` on the root barrel or Server-safe primitives (`Alert`, `Badge`, `Button`, `Card`, `Container`, `Field`, `IconButton`, `Input`, `Select`, `Skeleton`, `Spinner`, `VisuallyHidden`), and per-module `"use client"` on interactive APG primitives (`Dialog`, `Drawer`, `Tabs`, `Dropdown`, `Combobox`, `Carousel`).
- **React-Free Token Subpath:** `@luiquecruz/ui/tokens` exports token metadata and `cn()` without importing `react` or `react-dom`.
- **Single Deduplicated Tailwind v4 Scan:** Importing `@luiquecruz/ui/styles.css` loads all semantic tokens and declares `@source "../";` so Tailwind v4 scans compiled UI classes in one pass.

## Installation (GitHub Packages)

Configure your consumer repository `.npmrc` to route the `@luiquecruz` scope to GitHub Packages:

```ini
@luiquecruz:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

Then install `@luiquecruz/ui` alongside React 19:

```bash
pnpm add @luiquecruz/ui react react-dom
```

## Usage

### 1. Import the Tailwind v4 Stylesheet Preset

In your application's single CSS entrypoint (after `@import "tailwindcss";`):

```css
@import "tailwindcss";
@import "@luiquecruz/ui/styles.css";
```

### 2. Import Primitives via Tree-Shakeable Subpaths

```tsx
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import * as Drawer from '@luiquecruz/ui/drawer';
import { cn } from '@luiquecruz/ui/tokens';
```

## License

MIT
