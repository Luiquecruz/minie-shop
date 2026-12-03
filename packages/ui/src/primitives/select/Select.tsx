import type { Ref, SelectHTMLAttributes } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Size presets supported by `Select`.
 */
export type SelectSize = 'sm' | 'md' | 'lg';

/**
 * Props for the `Select` styled native `<select>` primitive.
 */
export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  /** Optional ref forwarded to the native `<select>` element. */
  ref?: Ref<HTMLSelectElement>;
  /** Visual height and padding preset. */
  size?: SelectSize;
  /** Native HTML `size` attribute forwarded to `<select>` when needed. */
  htmlSize?: number;
  /** Marks the control invalid (`aria-invalid="true"`) and applies danger border styling. */
  invalid?: boolean;
  /** Optional wrapper class name around the select and chevron icon. */
  wrapperClassName?: string;
}

const SELECT_SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'min-h-9 py-1.5 pl-3 pr-9 text-sm',
  md: 'min-h-10 py-2 pl-3.5 pr-10 text-sm',
  lg: 'min-h-11 py-2.5 pl-4 pr-11 text-base',
};

/**
 * Server-safe styled native `<select>` primitive using `appearance-none` and a decorative chevron SVG
 * while preserving full native keyboard, touch, and assistive-technology semantics.
 */
export function Select({
  ref,
  size = 'md',
  htmlSize,
  invalid = false,
  wrapperClassName,
  className,
  'aria-invalid': ariaInvalid,
  children,
  ...props
}: SelectProps) {
  const resolvedAriaInvalid = ariaInvalid ?? (invalid ? true : undefined);

  return (
    <div className={cn('relative inline-flex w-full items-center', wrapperClassName)}>
      <select
        ref={ref}
        size={htmlSize}
        aria-invalid={resolvedAriaInvalid}
        className={cn(
          'w-full appearance-none rounded-xl border border-border bg-surface-input text-fg-heading transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-55 aria-[invalid=true]:border-danger user-invalid:border-danger',
          SELECT_SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 flex items-center text-fg-muted"
      >
        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path
            d="m5.75 7.75 4.25 4.5 4.25-4.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </div>
  );
}
