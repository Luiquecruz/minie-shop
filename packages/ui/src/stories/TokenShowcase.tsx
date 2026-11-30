import {
  CONTAINER_MAX_WIDTH_PX,
  ELEVATION_TOKENS,
  SEMANTIC_COLOR_TOKENS,
  STATUS_TONES,
  Z_INDEX_TOKENS,
  cn,
} from '../tokens/index.js';

/**
 * Available sections rendered by `TokenShowcase`.
 */
export type TokenShowcaseSection = 'colors' | 'status' | 'skeletons' | 'elevation' | 'typography';

/**
 * Props for the `@luiquecruz/ui` Design Token Showcase component.
 */
export interface TokenShowcaseProps {
  /** Which token category to render in the showcase. */
  section: TokenShowcaseSection;
  /** Optional container class overrides. */
  className?: string;
}

const SURFACE_SWATCHES = [
  { label: 'Page Background', token: SEMANTIC_COLOR_TOKENS.surface.page, className: 'bg-bg' },
  {
    label: 'Secondary Surface',
    token: SEMANTIC_COLOR_TOKENS.surface.secondary,
    className: 'bg-bg-secondary',
  },
  {
    label: 'Tertiary Surface',
    token: SEMANTIC_COLOR_TOKENS.surface.tertiary,
    className: 'bg-bg-tertiary',
  },
  { label: 'Card Surface', token: SEMANTIC_COLOR_TOKENS.surface.card, className: 'bg-surface' },
  {
    label: 'Subtle Card Surface',
    token: SEMANTIC_COLOR_TOKENS.surface.cardSubtle,
    className: 'bg-surface-subtle',
  },
  {
    label: 'Input Surface',
    token: SEMANTIC_COLOR_TOKENS.surface.input,
    className: 'bg-surface-input',
  },
  {
    label: 'Chip Surface',
    token: SEMANTIC_COLOR_TOKENS.surface.chip,
    className: 'bg-surface-chip',
  },
  {
    label: 'Chip Hover Surface',
    token: SEMANTIC_COLOR_TOKENS.surface.chipHover,
    className: 'bg-surface-chip-hover',
  },
] as const;

const BRAND_SWATCHES = [
  { label: 'Brand Default', token: SEMANTIC_COLOR_TOKENS.brand.default, className: 'bg-brand' },
  {
    label: 'Brand Hover',
    token: SEMANTIC_COLOR_TOKENS.brand.hover,
    className: 'bg-brand-hover',
  },
  {
    label: 'Brand Light',
    token: SEMANTIC_COLOR_TOKENS.brand.light,
    className: 'bg-brand-light',
  },
  {
    label: 'Brand Subtle',
    token: SEMANTIC_COLOR_TOKENS.brand.subtle,
    className: 'bg-brand-subtle border border-brand-border',
  },
] as const;

const STATUS_CONFIG = {
  info: {
    label: 'Info',
    description: 'Neutral informational banners and helpful inline guidance.',
    cardClass: 'bg-info-bg border-info-border',
    accentClass: 'bg-info',
    vars: [
      SEMANTIC_COLOR_TOKENS.status.info,
      SEMANTIC_COLOR_TOKENS.status.infoBg,
      SEMANTIC_COLOR_TOKENS.status.infoBorder,
    ],
  },
  success: {
    label: 'Success',
    description: 'Confirmed actions, in-stock status, and applied discounts.',
    cardClass: 'bg-success-bg border-success-border',
    accentClass: 'bg-success',
    vars: [
      SEMANTIC_COLOR_TOKENS.status.success,
      SEMANTIC_COLOR_TOKENS.status.successBg,
      SEMANTIC_COLOR_TOKENS.status.successBorder,
    ],
  },
  warning: {
    label: 'Warning',
    description: 'Low stock alerts, pending changes, and cautionary notices.',
    cardClass: 'bg-warning-bg border-warning-border',
    accentClass: 'bg-warning',
    vars: [
      SEMANTIC_COLOR_TOKENS.status.warning,
      SEMANTIC_COLOR_TOKENS.status.warningBg,
      SEMANTIC_COLOR_TOKENS.status.warningBorder,
    ],
  },
  danger: {
    label: 'Danger',
    description: 'Validation errors, out-of-stock blocks, and destructive confirmations.',
    cardClass: 'bg-danger-bg border-danger-border',
    accentClass: 'bg-danger',
    vars: [
      SEMANTIC_COLOR_TOKENS.status.danger,
      SEMANTIC_COLOR_TOKENS.status.dangerBg,
      SEMANTIC_COLOR_TOKENS.status.dangerBorder,
    ],
  },
} as const;

const ELEVATION_CARDS = [
  { label: 'Card SM', token: ELEVATION_TOKENS.cardSm, shadowClass: 'shadow-card-sm' },
  { label: 'Card MD', token: ELEVATION_TOKENS.cardMd, shadowClass: 'shadow-card-md' },
  { label: 'Card LG', token: ELEVATION_TOKENS.cardLg, shadowClass: 'shadow-card-lg' },
  { label: 'Floating Bar', token: ELEVATION_TOKENS.floatingBar, shadowClass: 'shadow-floating' },
] as const;

/**
 * Interactive documentation showcase for `@luiquecruz/ui` CSS-first `light-dark()` semantic tokens.
 */
export function TokenShowcase({ section, className }: TokenShowcaseProps) {
  if (section === 'colors') {
    return (
      <section aria-labelledby="tokens-colors-heading" className={cn('space-y-8 p-4', className)}>
        <header className="space-y-1">
          <h1 id="tokens-colors-heading" className="text-2xl font-bold tracking-tight text-fg-heading">
            Semantic Color Tokens
          </h1>
          <p className="text-sm text-fg">
            Two-tier CSS-first <code className="font-mono text-xs text-fg-heading">light-dark()</code>{' '}
            tokens driven by <code className="font-mono text-xs text-fg-heading">html[data-theme]</code>.
          </p>
        </header>

        <div className="space-y-3">
          <h2 className="text-base font-semibold text-fg-heading">Brand Scale</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BRAND_SWATCHES.map((swatch) => (
              <div
                key={swatch.token}
                className="overflow-hidden rounded-xl border border-border bg-surface shadow-card-sm"
              >
                <div className={cn('h-16 w-full', swatch.className)} aria-hidden="true" />
                <div className="space-y-0.5 p-3">
                  <p className="text-sm font-semibold text-fg-heading">{swatch.label}</p>
                  <p className="font-mono text-xs text-fg-muted">{swatch.token}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-semibold text-fg-heading">Surface &amp; Border Hierarchy</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SURFACE_SWATCHES.map((swatch) => (
              <div
                key={swatch.token}
                className="overflow-hidden rounded-xl border border-border bg-surface shadow-card-sm"
              >
                <div
                  className={cn('h-16 w-full border-b border-border-subtle', swatch.className)}
                  aria-hidden="true"
                />
                <div className="space-y-0.5 p-3">
                  <p className="text-sm font-semibold text-fg-heading">{swatch.label}</p>
                  <p className="font-mono text-xs text-fg-muted">{swatch.token}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section === 'status') {
    return (
      <section aria-labelledby="tokens-status-heading" className={cn('space-y-6 p-4', className)}>
        <header className="space-y-1">
          <h1 id="tokens-status-heading" className="text-2xl font-bold tracking-tight text-fg-heading">
            Status Scales
          </h1>
          <p className="text-sm text-fg">
            Semantic status surfaces, borders, and indicator accents verified across Light and Dark modes.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {STATUS_TONES.map((tone) => {
            const config = STATUS_CONFIG[tone];
            return (
              <article
                key={tone}
                className={cn('rounded-xl border p-4 shadow-card-sm', config.cardClass)}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn('inline-block h-3 w-3 shrink-0 rounded-full', config.accentClass)}
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-fg-heading">{config.label}</h2>
                </div>
                <p className="mt-2 text-sm text-fg-heading">{config.description}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {config.vars.map((cssVar) => (
                    <li
                      key={cssVar}
                      className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-xs text-fg-heading"
                    >
                      {cssVar}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  if (section === 'skeletons') {
    return (
      <section aria-labelledby="tokens-skeletons-heading" className={cn('space-y-6 p-4', className)}>
        <header className="space-y-1">
          <h1 id="tokens-skeletons-heading" className="text-2xl font-bold tracking-tight text-fg-heading">
            Adaptive Skeletons
          </h1>
          <p className="text-sm text-fg">
            Theme-adaptive <code className="font-mono text-xs text-fg-heading">.skeleton-shimmer</code>{' '}
            surfaces that respect <code className="font-mono text-xs text-fg-heading">prefers-reduced-motion</code>.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              aria-hidden="true"
              className="overflow-hidden rounded-xl border border-border bg-surface shadow-card-sm"
            >
              <div className="skeleton-shimmer aspect-[4/3] w-full" />
              <div className="space-y-2.5 p-4">
                <div className="skeleton-shimmer h-3.5 w-1/3 rounded-md" />
                <div className="skeleton-shimmer h-5 w-4/5 rounded-md" />
                <div className="skeleton-shimmer h-4 w-full rounded-md" />
                <div className="skeleton-shimmer h-4 w-2/5 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (section === 'elevation') {
    return (
      <section aria-labelledby="tokens-elevation-heading" className={cn('space-y-8 p-4', className)}>
        <header className="space-y-1">
          <h1 id="tokens-elevation-heading" className="text-2xl font-bold tracking-tight text-fg-heading">
            Elevation, Layout &amp; Z-Index
          </h1>
          <p className="text-sm text-fg">
            Light and Dark shadow tokens, container boundary ({CONTAINER_MAX_WIDTH_PX}px), and stacking layers.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {ELEVATION_CARDS.map((card) => (
            <div
              key={card.token}
              className={cn(
                'flex flex-col justify-between rounded-xl border border-border bg-surface p-5',
                card.shadowClass,
              )}
            >
              <p className="text-base font-semibold text-fg-heading">{card.label}</p>
              <p className="mt-4 font-mono text-xs text-fg-muted">{card.token}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 shadow-card-sm">
          <h2 className="text-base font-semibold text-fg-heading">Z-Index Scale</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(Z_INDEX_TOKENS).map(([name, cssVar]) => (
              <div key={cssVar} className="rounded-lg border border-border-subtle bg-surface-subtle p-3">
                <dt className="text-xs font-semibold text-fg-heading">{name}</dt>
                <dd className="mt-1 font-mono text-xs text-fg-muted">{cssVar}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="tokens-typography-heading" className={cn('space-y-6 p-4', className)}>
      <header className="space-y-1">
        <h1 id="tokens-typography-heading" className="text-2xl font-bold tracking-tight text-fg-heading">
          Typography &amp; Foreground Hierarchy
        </h1>
        <p className="text-sm text-fg">
          System sans-serif and monospace stacks paired with WCAG 2.1 AA foreground tokens.
        </p>
      </header>

      <div className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-card-sm">
        <p className="text-3xl font-extrabold tracking-tight text-fg-heading">
          Heading Display — Progressive Minie Shop
        </p>
        <p className="text-xl font-bold text-fg-heading">
          Section Title — Semantic Design System
        </p>
        <p className="text-base text-fg">
          Body Copy ({SEMANTIC_COLOR_TOKENS.foreground.body}): Crisp, readable default foreground
          text designed for product descriptions, filter controls, and cart summaries.
        </p>
        <p className="text-sm text-fg-muted">
          Muted Caption ({SEMANTIC_COLOR_TOKENS.foreground.muted}): Secondary metadata, SKU hints,
          and token labels rendered on primary surfaces.
        </p>
        <p className="font-mono text-sm text-fg-heading">
          Monospace (--font-mono): R$ 1.299,00 | @luiquecruz/ui/tokens
        </p>
      </div>
    </section>
  );
}
