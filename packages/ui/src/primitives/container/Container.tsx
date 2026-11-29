import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Props for the `Container` layout boundary primitive.
 */
export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  /** Content constrained within the canonical 1280px storefront width. */
  children: ReactNode;
}

/**
 * Centered layout container enforcing the canonical `1280px` (`max-w-storefront`) boundary with responsive horizontal padding.
 */
export function Container({ children, className, ...props }: ContainerProps) {
  return (
    <div className={cn('mx-auto w-full max-w-storefront px-4 sm:px-6', className)} {...props}>
      {children}
    </div>
  );
}
