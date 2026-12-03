import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Size presets supported by `Input`.
 */
export type InputSize = 'sm' | 'md' | 'lg';

/**
 * Props for the `Input` native text control primitive.
 */
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Optional ref forwarded to the native `<input>` element. */
  ref?: Ref<HTMLInputElement>;
  /** Visual height and padding preset. */
  size?: InputSize;
  /** Native HTML `size` attribute forwarded to `<input>` when needed. */
  htmlSize?: number;
  /** Marks the control invalid (`aria-invalid="true"`) and applies danger border styling. */
  invalid?: boolean;
  /** Optional leading decorative icon or prefix rendered inside the input frame. */
  startAdornment?: ReactNode;
  /** Optional trailing decorative icon or suffix rendered inside the input frame. */
  endAdornment?: ReactNode;
  /** Optional wrapper class name when adornments are present. */
  wrapperClassName?: string;
}

const INPUT_SIZE_CLASSES: Record<InputSize, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-sm',
  md: 'min-h-10 px-3.5 py-2 text-sm',
  lg: 'min-h-11 px-4 py-2.5 text-base',
};

const INPUT_BASE_CLASSES =
  'w-full rounded-xl border border-border bg-surface-input text-fg-heading placeholder:text-fg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-55 aria-[invalid=true]:border-danger user-invalid:border-danger';

/**
 * Server-safe styled native `<input>` primitive with semantic dark-mode tokens,
 * visible `:focus-visible` outline, and optional start/end adornments.
 */
export function Input({
  ref,
  size = 'md',
  htmlSize,
  invalid = false,
  startAdornment,
  endAdornment,
  wrapperClassName,
  className,
  'aria-invalid': ariaInvalid,
  ...props
}: InputProps) {
  const resolvedAriaInvalid = ariaInvalid ?? (invalid ? true : undefined);

  if (!startAdornment && !endAdornment) {
    return (
      <input
        ref={ref}
        size={htmlSize}
        aria-invalid={resolvedAriaInvalid}
        className={cn(INPUT_BASE_CLASSES, INPUT_SIZE_CLASSES[size], className)}
        {...props}
      />
    );
  }

  return (
    <div
      className={cn(
        'relative flex w-full items-center rounded-xl border border-border bg-surface-input transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand has-[input:disabled]:opacity-55 has-[input[aria-invalid=true]]:border-danger has-[input:user-invalid]:border-danger',
        wrapperClassName,
      )}
    >
      {startAdornment && (
        <span className="pointer-events-none flex shrink-0 items-center pl-3 text-fg-muted">
          {startAdornment}
        </span>
      )}
      <input
        ref={ref}
        size={htmlSize}
        aria-invalid={resolvedAriaInvalid}
        className={cn(
          'w-full bg-transparent text-fg-heading placeholder:text-fg-muted focus:outline-none disabled:cursor-not-allowed',
          INPUT_SIZE_CLASSES[size],
          Boolean(startAdornment) && 'pl-2',
          Boolean(endAdornment) && 'pr-2',
          className,
        )}
        {...props}
      />
      {endAdornment && (
        <span className="flex shrink-0 items-center pr-3 text-fg-muted">{endAdornment}</span>
      )}
    </div>
  );
}
