import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Elevation presets supported by `CardRoot`.
 */
export type CardElevation = 'none' | 'sm' | 'md' | 'lg';

/**
 * Props for `CardRoot` (`Card.Root`).
 */
export interface CardRootProps extends HTMLAttributes<HTMLDivElement> {
  /** Semantic shadow elevation level. */
  elevation?: CardElevation;
  /** Adds subtle hover elevation and border highlight for clickable cards. */
  interactive?: boolean;
  /** Card compound children (`Card.Header`, `Card.Body`, `Card.Footer`). */
  children: ReactNode;
}

/**
 * Props for `CardHeader` (`Card.Header`).
 */
export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  /** Header content rendered at the top of the card. */
  children: ReactNode;
}

/**
 * Props for `CardBody` (`Card.Body`).
 */
export interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {
  /** Primary body content of the card. */
  children: ReactNode;
}

/**
 * Props for `CardFooter` (`Card.Footer`).
 */
export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  /** Footer actions or metadata rendered at the bottom of the card. */
  children: ReactNode;
}

const ELEVATION_CLASSES: Record<CardElevation, string> = {
  none: 'shadow-none',
  sm: 'shadow-card-sm',
  md: 'shadow-card-md',
  lg: 'shadow-card-lg',
};

/**
 * Root container of the RSC-safe `Card` compound component (`import * as Card from '@luiquecruz/ui/card'`).
 */
export function CardRoot({
  elevation = 'sm',
  interactive = false,
  className,
  children,
  ...props
}: CardRootProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-border bg-surface text-fg',
        ELEVATION_CLASSES[elevation],
        interactive && 'transition-shadow hover:border-brand-border hover:shadow-card-md',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Top section of a `Card` separated by a subtle bottom border.
 */
export function CardHeader({ className, children, ...props }: CardHeaderProps) {
  return (
    <div className={cn('border-b border-border-subtle px-5 py-4', className)} {...props}>
      {children}
    </div>
  );
}

/**
 * Primary content region of a `Card`.
 */
export function CardBody({ className, children, ...props }: CardBodyProps) {
  return (
    <div className={cn('px-5 py-4', className)} {...props}>
      {children}
    </div>
  );
}

/**
 * Bottom action/summary region of a `Card` separated by a subtle top border.
 */
export function CardFooter({ className, children, ...props }: CardFooterProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle px-5 py-3.5',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
