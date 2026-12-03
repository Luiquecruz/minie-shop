import { useId, type ReactNode } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Accessible control props injected by `Field` when using a render-function child.
 */
export interface FieldControlProps {
  /** Unique ID matching `<label htmlFor={id}>`. */
  id: string;
  /** Space-separated IDs referencing visible description and/or error messages. */
  'aria-describedby'?: string;
  /** Present and `true` only when `error` is rendered. */
  'aria-invalid'?: true;
  /** Convenience boolean matching `Boolean(error)` for `@luiquecruz/ui` controls. */
  invalid: boolean;
  /** Propagates `required` to the underlying form control. */
  required?: boolean;
}

/**
 * Props for the `Field` accessible form-control wrapper primitive.
 */
export interface FieldProps {
  /** Optional explicit control ID; defaults to a deterministic `React.useId()` value. */
  id?: string;
  /** Visible `<label>` text programmatically linked via `htmlFor`. */
  label: ReactNode;
  /** Optional persistent helper text linked via `aria-describedby`. */
  description?: ReactNode;
  /** Optional validation error message linked via `aria-describedby`. */
  error?: ReactNode;
  /** Controls whether the field error uses `role="alert"` (`'alert'`) or omits it for external error summaries (`'none'`). */
  errorLiveMode?: 'alert' | 'none';
  /** Marks the field as required both visually and in `FieldControlProps`. */
  required?: boolean;
  /** Optional container class overrides. */
  className?: string;
  /** Either a render callback receiving wired `FieldControlProps` or static control nodes. */
  children: ReactNode | ((controlProps: FieldControlProps) => ReactNode);
}

/**
 * Server-safe accessible form field wrapper wiring `<label htmlFor>`, `aria-describedby`,
 * and `aria-invalid` via `React.useId()`.
 */
export function Field({
  id,
  label,
  description,
  error,
  errorLiveMode = 'alert',
  required = false,
  className,
  children,
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const descriptionId = description ? `${controlId}-description` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined;
  const hasError = Boolean(error);

  const controlProps: FieldControlProps = {
    id: controlId,
    'aria-describedby': describedBy,
    'aria-invalid': hasError ? true : undefined,
    invalid: hasError,
    required: required || undefined,
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={controlId} className="text-sm font-semibold text-fg-heading">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-danger-fg">
            *
          </span>
        )}
      </label>

      {typeof children === 'function' ? children(controlProps) : children}

      {description && (
        <p id={descriptionId} className="text-xs text-fg-muted">
          {description}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          role={errorLiveMode === 'alert' ? 'alert' : undefined}
          className="text-xs font-medium text-danger-fg"
        >
          {error}
        </p>
      )}
    </div>
  );
}
