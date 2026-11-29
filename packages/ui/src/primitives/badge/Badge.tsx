import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Semantic color tones supported by `Badge`.
 */
export type BadgeTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';

/**
 * Size presets supported by `Badge`.
 */
export type BadgeSize = 'sm' | 'md';

/**
 * Props for the `Badge` status and metadata pill primitive.
 */
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Semantic color tone backed by `light-dark()` tokens. */
  tone?: BadgeTone;
  /** Compact or standard pill sizing. */
  size?: BadgeSize;
  /** Badge text or inline content. */
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  brand: 'border-brand-border bg-brand-subtle text-brand-fg',
  neutral: 'border-border bg-surface-chip text-fg-heading',
  success: 'border-success-border bg-success-bg text-success-fg',
  warning: 'border-warning-border bg-warning-bg text-warning-fg',
  danger: 'border-danger-border bg-danger-bg text-danger-fg',
  info: 'border-info-border bg-info-bg text-info-fg',
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-xs',
};

/**
 * Server-safe semantic status and category badge backed by `light-dark()` tokens.
 */
export function Badge({
  tone = 'neutral',
  size = 'md',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-semibold leading-none whitespace-nowrap',
        TONE_CLASSES[tone],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
