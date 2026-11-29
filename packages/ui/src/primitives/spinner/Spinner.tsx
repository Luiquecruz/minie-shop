import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Size options supported by `Spinner`.
 */
export type SpinnerSize = 'sm' | 'md' | 'lg';

/**
 * Props for the `Spinner` loading indicator primitive.
 */
export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  /** Visual diameter of the spinner icon. */
  size?: SpinnerSize;
  /** Accessible status text announced to screen readers when not decorative. */
  label?: string;
  /** When true, hides the spinner from assistive technologies (e.g. inside a labeled loading Button). */
  decorative?: boolean;
}

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

/**
 * Accessible inline SVG loading indicator honoring `prefers-reduced-motion`.
 */
export function Spinner({
  size = 'md',
  label = 'Loading',
  decorative = false,
  className,
  ...props
}: SpinnerProps) {
  return (
    <span
      role={decorative ? undefined : 'status'}
      aria-hidden={decorative ? 'true' : undefined}
      className={cn('inline-flex items-center justify-center', className)}
      {...props}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className={cn('animate-spin motion-reduce:animate-none', SIZE_CLASSES[size])}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="3"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      {!decorative && <span className="sr-only">{label}</span>}
    </span>
  );
}
