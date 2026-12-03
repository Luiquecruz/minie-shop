import { memo, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@luiquecruz/ui/skeleton';
import { useCartItems, useCartSummaryState } from '../../hooks/useCart';
import { useCurrency } from '../../hooks/useCurrency';
import { useI18n } from '../../i18n';
import type { ShippingMethodId } from '../../types';

export interface CheckoutOrderSummaryProps {
  variant: 'sidebar' | 'mobile';
  installmentInterestCents: number;
  isTotalsLoading?: boolean;
  hasCurrencyMismatch?: boolean;
}

function getShippingDisplayName(
  id: ShippingMethodId,
  fallback: string,
  t: ReturnType<typeof useI18n>['t'],
): string {
  switch (id) {
    case 'standard':
      return t('cart.shipping.standard.name');
    case 'express':
      return t('cart.shipping.express.name');
    case 'pickup':
      return t('cart.shipping.pickup.name');
    default:
      return fallback;
  }
}

/**
 * Displays checkout line items, subtotal, coupon discount, shipping, installment interest,
 * and final total in either a sticky desktop sidebar or an upfront collapsible mobile summary.
 */
export const CheckoutOrderSummary = memo(function CheckoutOrderSummary({
  variant,
  installmentInterestCents,
  isTotalsLoading = false,
  hasCurrencyMismatch = false,
}: CheckoutOrderSummaryProps) {
  const items = useCartItems();
  const {
    totalUnits,
    subtotal,
    discountAmount,
    shippingCost,
    shippingOptions,
    total,
    appliedCoupon,
    shippingMethod,
  } = useCartSummaryState();
  const { formatPrice } = useCurrency();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobilePanelId = useId();
  const headingId = useId();

  const selectedShipping =
    shippingOptions.find((opt) => opt.id === shippingMethod) ??
    shippingOptions[0];
  const shippingLabel = getShippingDisplayName(
    shippingMethod,
    selectedShipping?.name ?? shippingMethod,
    t,
  );
  const grandTotal = total + installmentInterestCents;
  const formattedTotal = isTotalsLoading
    ? '...'
    : hasCurrencyMismatch
      ? '—'
      : formatPrice(grandTotal);

  const summaryBody = (
    <div className="flex flex-col gap-4">
      <ul className="m-0 flex list-none flex-col gap-3 border-b border-border-subtle p-0 pb-4">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-start justify-between gap-3 text-sm"
          >
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate font-semibold text-fg-heading">
                {item.name}
              </p>
              <p className="m-0 text-xs text-fg-muted">
                {item.quantity}x ·{' '}
                {isTotalsLoading
                  ? '...'
                  : hasCurrencyMismatch
                    ? '—'
                    : formatPrice(item.price.amount)}
              </p>
            </div>
            <span className="shrink-0 font-semibold tabular-nums text-fg-heading">
              {isTotalsLoading ? (
                <Skeleton variant="text" className="inline-block h-4 w-16" />
              ) : hasCurrencyMismatch ? (
                '—'
              ) : (
                formatPrice(item.price.amount * item.quantity)
              )}
            </span>
          </li>
        ))}
      </ul>

      <dl className="m-0 flex flex-col gap-2.5 text-sm" aria-busy={isTotalsLoading}>
        <div className="flex items-center justify-between gap-2 text-fg">
          <dt>{t('checkout.subtotal')}</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg-heading">
            {isTotalsLoading ? (
              <Skeleton variant="text" className="inline-block h-4 w-20" />
            ) : hasCurrencyMismatch ? (
              '—'
            ) : (
              formatPrice(subtotal)
            )}
          </dd>
        </div>

        {appliedCoupon && (discountAmount > 0 || isTotalsLoading || hasCurrencyMismatch) && (
          <div className="flex items-center justify-between gap-2 text-success">
            <dt>{t('checkout.discount', { code: appliedCoupon.code })}</dt>
            <dd className="m-0 font-bold tabular-nums">
              {isTotalsLoading ? (
                <Skeleton variant="text" className="inline-block h-4 w-16" />
              ) : hasCurrencyMismatch ? (
                '—'
              ) : (
                `-${formatPrice(discountAmount)}`
              )}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-fg">
          <dt>{t('checkout.shipping', { name: shippingLabel })}</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg-heading">
            {isTotalsLoading ? (
              <Skeleton variant="text" className="inline-block h-4 w-16" />
            ) : hasCurrencyMismatch ? (
              '—'
            ) : shippingCost === 0 ? (
              <span className="text-success">{t('checkout.free')}</span>
            ) : (
              formatPrice(shippingCost)
            )}
          </dd>
        </div>

        {(installmentInterestCents > 0 || isTotalsLoading || hasCurrencyMismatch) && (
          <div className="flex items-center justify-between gap-2 text-fg">
            <dt>{t('checkout.installmentInterest')}</dt>
            <dd className="m-0 font-semibold tabular-nums text-fg-heading">
              {isTotalsLoading ? (
                <Skeleton variant="text" className="inline-block h-4 w-16" />
              ) : hasCurrencyMismatch ? (
                '—'
              ) : (
                `+${formatPrice(installmentInterestCents)}`
              )}
            </dd>
          </div>
        )}

        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border-subtle pt-3 text-base font-extrabold text-fg-heading">
          <dt>{t('checkout.total')}</dt>
          <dd className="m-0 tabular-nums">{formattedTotal}</dd>
        </div>
      </dl>

      <div className="flex items-center justify-between border-t border-border-subtle pt-3">
        <span className="text-xs text-fg-muted">
          {t('checkout.itemsCount', { count: totalUnits })}
        </span>
        <Link
          to="/cart"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {t('checkout.editCart')}
        </Link>
      </div>
    </div>
  );

  if (variant === 'mobile') {
    return (
      <section
        aria-label={t('checkout.summaryHeading')}
        className="rounded-2xl border border-border bg-surface shadow-card-sm lg:hidden"
      >
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={mobilePanelId}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-bold text-fg-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <span>
            {t('checkout.mobileSummaryToggle', {
              count: totalUnits,
              total: formattedTotal,
            })}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className={`h-4 w-4 shrink-0 text-fg-muted transition-transform ${
              mobileOpen ? 'rotate-180' : ''
            }`}
          >
            <path
              d="m5.75 7.75 4.25 4.5 4.25-4.5"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {mobileOpen && (
          <div
            id={mobilePanelId}
            className="border-t border-border-subtle px-4 py-4"
          >
            {summaryBody}
          </div>
        )}
      </section>
    );
  }

  return (
    <aside
      className="hidden h-fit flex-col gap-5 rounded-2xl border border-border bg-surface p-6 shadow-card-sm lg:sticky lg:top-20 lg:flex"
      aria-labelledby={headingId}
    >
      <div className="border-b border-border-subtle pb-3">
        <h2
          id={headingId}
          className="m-0 text-lg font-extrabold text-fg-heading"
        >
          {t('checkout.summaryHeading')}
        </h2>
      </div>
      {summaryBody}
    </aside>
  );
});

export default CheckoutOrderSummary;
