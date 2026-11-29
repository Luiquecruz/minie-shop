import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Props for the `VisuallyHidden` screen-reader utility primitive.
 */
export interface VisuallyHiddenProps extends HTMLAttributes<HTMLSpanElement> {
  /** Content exposed to assistive technologies while remaining hidden visually. */
  children: ReactNode;
  /** When true, becomes visible on `:focus-within` (useful for skip links). */
  focusable?: boolean;
}

/**
 * Hides content visually while keeping it accessible to screen readers using Tailwind's `sr-only`.
 */
export function VisuallyHidden({
  children,
  focusable = false,
  className,
  ...props
}: VisuallyHiddenProps) {
  return (
    <span className={cn('sr-only', focusable && 'focus-within:not-sr-only', className)} {...props}>
      {children}
    </span>
  );
}
