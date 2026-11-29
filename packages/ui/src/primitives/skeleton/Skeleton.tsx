import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Geometric presets supported by `Skeleton`.
 */
export type SkeletonVariant = 'rectangular' | 'text' | 'circle';

/**
 * Props for the `Skeleton` adaptive loading placeholder primitive.
 */
export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** Shape preset controlling corner radius and default dimensions. */
  variant?: SkeletonVariant;
}

const VARIANT_CLASSES: Record<SkeletonVariant, string> = {
  rectangular: 'rounded-xl',
  text: 'h-4 rounded-md',
  circle: 'rounded-full',
};

/**
 * Theme-adaptive `light-dark()` shimmer placeholder compliant with `prefers-reduced-motion`.
 */
export function Skeleton({
  variant = 'rectangular',
  className,
  'aria-hidden': ariaHidden = true,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden={ariaHidden}
      className={cn('skeleton-shimmer', VARIANT_CLASSES[variant], className)}
      {...props}
    />
  );
}
