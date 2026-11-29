import type { HTMLAttributes, ReactNode } from 'react';
import type { StatusTone } from '../../tokens/index.js';
import { cn } from '../../utils/cn.js';

/**
 * Semantic status tones supported by `Alert`.
 */
export type AlertTone = StatusTone;

/**
 * Props for the `Alert` inline feedback banner primitive.
 */
export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  /** Semantic severity tone (`info`, `success`, `warning`, or `danger`). */
  tone?: AlertTone;
  /** Optional concise heading rendered above the alert message. */
  title?: string;
  /** Alert body content. */
  children: ReactNode;
  /** Optional dismiss handler; when provided, renders an accessible close button. */
  onDismiss?: () => void;
  /** Accessible label for the optional dismiss button. */
  dismissLabel?: string;
  /** Optional trailing action slot (e.g. a retry `Button`). */
  action?: ReactNode;
}

const TONE_CLASSES: Record<AlertTone, { container: string; icon: string }> = {
  info: {
    container: 'border-info-border bg-info-bg text-fg-heading',
    icon: 'text-info-fg',
  },
  success: {
    container: 'border-success-border bg-success-bg text-fg-heading',
    icon: 'text-success-fg',
  },
  warning: {
    container: 'border-warning-border bg-warning-bg text-fg-heading',
    icon: 'text-warning-fg',
  },
  danger: {
    container: 'border-danger-border bg-danger-bg text-fg-heading',
    icon: 'text-danger-fg',
  },
};

function AlertIcon({ tone }: { tone: AlertTone }) {
  if (tone === 'success') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.75" />
        <path
          d="M6.75 10.25 9 12.5l4.25-4.75"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (tone === 'warning') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0">
        <path
          d="M10 3.25 17.5 16.5h-15L10 3.25Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M10 8v4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <circle cx="10" cy="14.25" r="0.9" fill="currentColor" />
      </svg>
    );
  }

  if (tone === 'danger') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.75" />
        <path
          d="m7.5 7.5 5 5m0-5-5 5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5 shrink-0">
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.75" />
      <path d="M10 9.25v4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="10" cy="6.5" r="0.9" fill="currentColor" />
    </svg>
  );
}

/**
 * Accessible semantic status banner supporting `role="alert"` (warning/danger) and `role="status"` (info/success).
 */
export function Alert({
  tone = 'info',
  title,
  children,
  onDismiss,
  dismissLabel = 'Dismiss alert',
  action,
  role,
  className,
  ...props
}: AlertProps) {
  const defaultRole = tone === 'danger' || tone === 'warning' ? 'alert' : 'status';
  const styles = TONE_CLASSES[tone];

  return (
    <div
      role={role ?? defaultRole}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-4 text-sm',
        styles.container,
        className,
      )}
      {...props}
    >
      <span className={cn('mt-0.5 shrink-0', styles.icon)}>
        <AlertIcon tone={tone} />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-semibold text-fg-heading">{title}</p>}
        <div className="text-fg-heading">{children}</div>
        {action && <div className="pt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg text-fg-heading transition-colors hover:bg-surface-chip-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
            <path
              d="m6 6 8 8m0-8-8 8"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
