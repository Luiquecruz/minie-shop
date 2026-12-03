import type { RefObject } from 'react';
import { Alert } from '@luiquecruz/ui/alert';
import { useI18n } from '../../i18n';

export interface CheckoutErrorSummaryItem {
  path: string;
  fieldLabel: string;
  message: string;
}

export interface CheckoutErrorSummaryProps {
  items: readonly CheckoutErrorSummaryItem[];
  summaryRef: RefObject<HTMLDivElement | null>;
  onSelectField: (path: string) => void;
}

/**
 * Accessible top-level checkout Error Summary (`role="alert"`, `tabIndex={-1}`)
 * that receives keyboard focus on failed submit and provides 1-click focus jumps
 * to each invalid field.
 */
export function CheckoutErrorSummary({
  items,
  summaryRef,
  onSelectField,
}: CheckoutErrorSummaryProps) {
  const { t } = useI18n();

  if (items.length === 0) {
    return null;
  }

  return (
    <div
      ref={summaryRef}
      tabIndex={-1}
      className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <Alert
        tone="danger"
        role="alert"
        title={t('checkout.errorSummaryTitle', { count: items.length })}
      >
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5">
          {items.map((item) => (
            <li key={item.path}>
              <button
                type="button"
                onClick={() => onSelectField(item.path)}
                className="min-h-11 py-1 text-left font-medium text-danger-fg underline underline-offset-2 transition-colors hover:text-fg-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span className="font-semibold">{item.fieldLabel}:</span>{' '}
                {item.message}
              </button>
            </li>
          ))}
        </ul>
      </Alert>
    </div>
  );
}

export default CheckoutErrorSummary;
