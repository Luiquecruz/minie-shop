/**
 * Visual hierarchy variants supported by `Button` and `IconButton`.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * Size presets supported by `Button` and `IconButton`.
 */
export type ButtonSize = 'sm' | 'md' | 'lg';

export const BUTTON_BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55';

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-brand-solid text-white shadow-card-sm hover:not-disabled:bg-brand-solid-hover',
  secondary:
    'border border-border bg-surface text-fg-heading shadow-card-sm hover:not-disabled:bg-surface-subtle',
  ghost: 'border border-transparent bg-transparent text-fg-heading hover:not-disabled:bg-surface-chip',
  danger:
    'border border-transparent bg-danger-solid text-white shadow-card-sm hover:not-disabled:bg-danger-solid-hover',
};
